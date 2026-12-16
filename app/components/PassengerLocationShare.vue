<script setup lang="ts">
import type { Booking } from '~/types/api'
import { useTrackingService } from '~/services/tracking'
//passenger ride details
//Passenger shares their position with the driver
const props = defineProps<{ booking: Booking }>()

const config = useRuntimeConfig()
const service = useTrackingService()

const sharing = ref(false)
const error = ref('')
const note = ref('')
const lastSent = ref<Date | null>(null)
let watchId: number | null = null
let lastSentAt = 0

const rideActive = computed(() => props.booking.status === 'Accepted')

function clearWatch() {
  if (watchId !== null) navigator.geolocation.clearWatch(watchId)
  watchId = null
}

async function push(pos: GeolocationPosition) {
  const now = Date.now()
  if (now - lastSentAt < SHARE_EVERY_MS) return
  lastSentAt = now
  try {
    await service.sendPassenger(props.booking.id, { lat: pos.coords.latitude, lng: pos.coords.longitude })
    lastSent.value = new Date()
    error.value = ''
  } catch (e) {
    const err = toApiError(e)
    error.value = err.message
    if (err.code === 'NO_ACTIVE_RIDE') await stop()
  }
}

function onGeoError(e: GeolocationPositionError) {
  if (e.code === 1) {
    error.value = 'Location permission was denied. Allow location access in your browser to share.'
    clearWatch()
    sharing.value = false
  } else if (e.code === 2) {
    error.value = 'Your location is unavailable right now.'
  } else {
    error.value = 'Getting your location took too long. Trying again.'
  }
}

function start() {
  error.value = ''
  note.value = ''
  if (!('geolocation' in navigator)) {
    error.value = 'This browser cannot share location.'
    return
  }
  sharing.value = true
  lastSentAt = 0
  watchId = navigator.geolocation.watchPosition(push, onGeoError, {
    enableHighAccuracy: true,
    maximumAge: 5000,
    timeout: 15000
  })
}

async function stop() {
  clearWatch()
  sharing.value = false
  try {
    await service.stopPassenger(props.booking.id)
  } catch {
    // A failed stop is not fatal: the driver sees the time of the last update.
  }
}

async function useTestLocation() {
  error.value = ''
  try {
    await service.devPassengerNearby(props.booking.id)
    note.value = 'A test location near the pickup point was sent to the driver.'
  } catch (e) {
    error.value = toApiError(e).message
  }
}

// If the ride ends or is cancelled, stop sharing automatically.
watch(rideActive, (active) => {
  if (!active && sharing.value) stop()
})

// Leaving the page stops sharing, so the driver never sees an old position as if it were live.
onBeforeUnmount(() => {
  clearWatch()
  if (sharing.value) service.stopPassenger(props.booking.id).catch(() => {})
})
</script>

<template>
  <section v-if="rideActive" class="card" style="margin-top: 16px">
    <h2 style="margin-top: 0; font-size: 18px">Share my location with the driver</h2>
    <p class="meta">
      Only your assigned driver can see it, only during this accepted ride. Sharing stops when you turn it off or leave this page.
    </p>

    <p v-if="sharing" role="status">
      Sharing your location with {{ booking.driver?.name ?? 'your driver' }}.
      <span v-if="lastSent">Last sent {{ lastSent.toLocaleTimeString('en-PH') }}.</span>
    </p>
    <p v-else>Sharing is off.</p>

    <button type="button" :aria-pressed="sharing" class="btn-primary" style="min-height: 44px; padding: 0 20px" @click="sharing ? stop() : start()">
      {{ sharing ? 'Stop sharing' : 'Share my location' }}
    </button>

    <p v-if="note" role="status" style="color: #17613d">{{ note }}</p>
    <p v-if="error" role="alert" style="color: #8a1c1c">{{ error }}</p>

    <div v-if="config.public.useMock && config.public.showDevTools" style="margin-top: 12px; border: 2px dashed #b58900; border-radius: 12px; padding: 12px">
      <strong>Testing tools (mock only)</strong>
      <div style="margin-top: 8px">
        <button type="button" @click="useTestLocation">Send a test location near the pickup</button>
      </div>
    </div>
  </section>
</template>