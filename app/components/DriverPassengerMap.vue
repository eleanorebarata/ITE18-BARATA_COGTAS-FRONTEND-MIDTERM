
<script setup lang="ts">
import 'leaflet/dist/leaflet.css'
import type { PassengerLocationInfo } from '~/types/api'
import { useTrackingService } from '~/services/tracking'

const props = defineProps<{
  bookingId: string
}>()

const service = useTrackingService()

const info = ref<PassengerLocationInfo | null>(null)
const loading = ref(true)
const error = ref('')
const mapElement = ref<HTMLElement | null>(null)

let L: any = null
let map: any = null
let passengerMarker: any = null
let refreshTimer: ReturnType<typeof setInterval> | null = null
let busy = false
let destroyed = false

// Fetch passenger location
async function refreshLocation() {
  if (busy || destroyed) return

  busy = true

  try {
    info.value = await service.passengerForBooking(props.bookingId)
    error.value = ''

    await nextTick()
    updateMap()
  } catch (e) {
    error.value = toApiError(e).message
  } finally {
    loading.value = false
    busy = false
  }
}

// Update passenger marker
function updateMap() {
  if (!map || !L || !info.value) return

  const passenger = info.value.passenger

  if (!info.value.sharing || !passenger) {
    if (passengerMarker) {
      passengerMarker.remove()
      passengerMarker = null
    }

    return
  }

  const position = [
    passenger.lat,
    passenger.lng
  ]

  if (!passengerMarker) {
    passengerMarker = L.circleMarker(position, {
      radius: 11,
      color: '#17613d',
      weight: 3,
      fillColor: '#27a35e',
      fillOpacity: 1
    })
      .addTo(map)
      .bindTooltip('Passenger location')

    map.setView(position, 16)
  } else {
    passengerMarker.setLatLng(position)
  }
}

// Location freshness
const age = computed(() => {
  const updatedAt = info.value?.passenger?.updatedAt

  if (!updatedAt) return null

  return Math.max(
    0,
    Math.floor(
      (Date.now() - new Date(updatedAt).getTime()) / 1000
    )
  )
})

const stale = computed(() =>
  age.value !== null && age.value > 30
)

const updatedText = computed(() => {
  if (age.value === null) return ''

  if (age.value < 5) return 'Updated just now'

  return `Updated ${age.value} seconds ago`
})

// Initialize map
async function initializeMap() {
  if (!mapElement.value || destroyed) return

  try {
    const module: any = await import('leaflet')

    if (destroyed || !mapElement.value) return

    L = module.default ?? module

    map = L.map(mapElement.value, {
      scrollWheelZoom: false
    }).setView([8.956, 125.596], 14)

    L.tileLayer(
      'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors'
      }
    ).addTo(map)

    updateMap()
  } catch {
    error.value = 'Unable to load the tracking map.'
  }
}

// Start tracking
onMounted(async () => {
  await refreshLocation()
  await nextTick()
  await initializeMap()

  if (!destroyed) {
    refreshTimer = setInterval(refreshLocation, 3000)
  }
})

// Stop tracking when component is removed
onBeforeUnmount(() => {
  destroyed = true

  if (refreshTimer) {
    clearInterval(refreshTimer)
    refreshTimer = null
  }

  map?.remove()
  map = null
  passengerMarker = null
})
</script>

<template>
  <section class="driver-passenger-tracking">

    <!-- HEADER -->
    <div class="tracking-heading">
      <div>
        <h3>Passenger live location</h3>
        <p>Track your passenger before pickup.</p>
      </div>

      <span
        class="tracking-status"
        :class="{
          'is-live': info?.sharing && !stale
        }"
      >
        {{
          loading
            ? 'Checking...'
            : info?.sharing
              ? stale
                ? 'Outdated'
                : 'Live'
              : 'Not sharing'
        }}
      </span>
    </div>

    <!-- MAP -->
    <div class="passenger-map-wrapper">
      <div
        ref="mapElement"
        class="passenger-map"
      ></div>

      <!-- WAITING OVERLAY -->
      <div
        v-if="!loading && (!info?.sharing || !info?.passenger)"
        class="tracking-waiting-overlay"
      >
        <span class="waiting-icon">
          <AppIcon name="map-pin" :size="27" />
        </span>

        <strong>Waiting for passenger location</strong>

        <p>
          Your passenger has not shared their location yet.
          The map will update when sharing is enabled.
        </p>
      </div>

      <!-- LOADING -->
      <div
        v-if="loading"
        class="tracking-waiting-overlay"
      >
        <strong>Loading passenger location...</strong>
      </div>

      <!-- ERROR -->
      <div
        v-if="error"
        class="tracking-error-overlay"
        role="alert"
      >
        {{ error }}
      </div>
    </div>

    <!-- LOCATION INFORMATION -->
    <template v-if="info?.sharing && info?.passenger">

      <div class="tracking-location-info">
        <span class="location-dot"></span>

        <div>
          <strong>Passenger location</strong>
          <p>{{ updatedText }}</p>
        </div>
      </div>

      <p v-if="stale" class="tracking-warning">
        This location may be outdated. Ask the passenger to
        check their location sharing.
      </p>

    </template>

  </section>
</template>

<style scoped>
.driver-passenger-tracking {
  margin-top: 18px;
  padding: 17px;

  border: 1px solid #e1eae3;
  border-radius: 15px;

  background: #f9fbf9;
}

.tracking-heading {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;

  margin-bottom: 15px;
}

.tracking-heading h3 {
  margin: 0;
  color: #25392d;
  font-size: 15px;
  font-weight: 800;
}

.tracking-heading p {
  margin: 5px 0 0;
  color: #879389;
  font-size: 12px;
}

.tracking-status {
  padding: 6px 10px;
  border-radius: 30px;

  background: #f1e9d7;
  color: #89671c;

  font-size: 10px;
  font-weight: 800;
  white-space: nowrap;
}

.tracking-status.is-live {
  background: #e1f2e6;
  color: #17613d;
}

/* MAP */

.passenger-map-wrapper {
  position: relative;
  width: 100%;
  overflow: hidden;
  border-radius: 12px;
}

.passenger-map {
  width: 100%;
  height: 280px;
  background: #edf2ed;
}

/* WAITING MESSAGE */

.tracking-waiting-overlay {
  position: absolute;
  inset: 0;
  z-index: 500;

  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;

  padding: 20px;

  background: rgba(255,255,255,.94);
  text-align: center;
}

.waiting-icon {
  margin-bottom: 12px;
  color: #17613d;
}

.tracking-waiting-overlay strong {
  color: #304238;
  font-size: 13px;
}

.tracking-waiting-overlay p {
  max-width: 310px;
  margin: 8px 0 0;

  color: #879389;
  font-size: 12px;
  line-height: 1.6;
}

/* ERROR */

.tracking-error-overlay {
  position: absolute;
  z-index: 600;
  left: 10px;
  right: 10px;
  bottom: 10px;

  padding: 11px;
  border-radius: 9px;

  background: #fbe9e7;
  color: #a44941;
  font-size: 12px;
}

/* LOCATION DETAILS */

.tracking-location-info {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 13px;
}

.location-dot {
  width: 10px;
  height: 10px;
  flex-shrink: 0;

  border-radius: 50%;
  background: #27a35e;
}

.tracking-location-info strong {
  color: #304238;
  font-size: 12px;
}

.tracking-location-info p {
  margin: 3px 0 0;
  color: #879389;
  font-size: 11px;
}

.tracking-warning {
  padding: 10px;
  margin: 12px 0 0;

  border-radius: 8px;
  background: #fff3d6;
  color: #89671c;

  font-size: 12px;
  line-height: 1.5;
}

/* MOBILE */

@media (max-width: 650px) {
  .driver-passenger-tracking {
    padding: 13px;
  }

  .passenger-map {
    height: 240px;
  }

  .tracking-heading h3 {
    font-size: 14px;
  }
}
</style>
