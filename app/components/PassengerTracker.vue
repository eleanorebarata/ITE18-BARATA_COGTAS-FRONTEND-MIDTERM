<script setup lang="ts">
import type { Booking } from '~/types/api'
import type { PassengerTrackingInfo } from '~/services/tracking'
import { useTrackingService } from '~/services/tracking'
//driver Schedule tab
//Driver's ride map and the passenger's shared position
const props = defineProps<{ booking: Booking }>()

const service = useTrackingService()
const { sharing, error: shareError, lastSent, mine, start, stop } = useDriverSharing()

const info = ref<PassengerTrackingInfo | null>(null)
const error = ref('')
let timer: ReturnType<typeof setInterval> | undefined
let busy = false

async function poll() {
  if (busy) return
  busy = true
  try {
    info.value = await service.forDriver(props.booking.id)
    error.value = ''
  } catch (e) {
    error.value = toApiError(e).message
  } finally {
    busy = false
  }
}

function stopPolling() {
  if (timer) clearInterval(timer)
  timer = undefined
}

function startPolling() {
  stopPolling()
  if (props.booking.status === 'Accepted') {
    poll()
    timer = setInterval(poll, POLL_EVERY_MS)
  }
}

onMounted(startPolling)
watch(() => props.booking.status, startPolling)
onBeforeUnmount(stopPolling)

const age = computed(() => (info.value?.passenger ? ageSeconds(info.value.passenger.updatedAt, info.value.serverNow) : 0))
const stale = computed(() => !!info.value?.passenger && age.value * 1000 > STALE_AFTER_MS)
const distance = computed(() =>
  info.value?.passenger && info.value.pickup ? distanceKm(info.value.passenger, info.value.pickup) : null
)
const toPassenger = computed(() =>
  mine.value && info.value?.passenger ? distanceKm(mine.value, info.value.passenger) : null
)
const sentAt = computed(() => (lastSent.value ? new Date(lastSent.value).toLocaleTimeString('en-PH') : ''))
</script>

<template>
  <section v-if="booking.status === 'Accepted'" class="card" style="margin-top: 16px">
    <h2 style="margin-top: 0; font-size: 18px">Ride map</h2>
    <p class="meta">{{ booking.passengerName ?? 'Passenger' }} &middot; pickup at {{ booking.pickup }}</p>

    <!-- Driver shares their own location -->
    <div style="margin: 12px 0">
      <p v-if="sharing" role="status" style="margin: 0 0 8px">
        You are sharing your location with the passenger.<span v-if="sentAt"> Last sent {{ sentAt }}.</span>
      </p>
      <p v-else class="meta" style="margin: 0 0 8px">Turn on sharing so the passenger can see you coming.</p>
      <button type="button" class="btn-primary" :aria-pressed="sharing" style="min-height: 44px; padding: 0 20px" @click="sharing ? stop() : start()">
        {{ sharing ? 'Stop sharing' : 'Share my location' }}
      </button>
      <p v-if="shareError" role="alert" style="color: #8a1c1c">{{ shareError }}</p>
    </div>

    <p v-if="error" role="alert" style="color: #8a1c1c">{{ error }}</p>
    <p v-else-if="!info">Loading...</p>

    <template v-else>
      <p v-if="!info.passenger" role="status">Waiting for the passenger to share their location.</p>
      <p v-else-if="stale" role="status" style="background: #fdf3cc; padding: 12px; border-radius: 8px">
        The passenger's location was last updated {{ age }} seconds ago, so it may be out of date.
      </p>
      <template v-else>
        <p v-if="toPassenger !== null" role="status" style="margin-bottom: 4px">
          You are about {{ formatDistance(toPassenger) }} from the passenger (straight line).
        </p>
        <p v-else-if="distance !== null" role="status" style="margin-bottom: 4px">
          The passenger is about {{ formatDistance(distance) }} from the pickup point (straight line).
        </p>
      </template>

      <ClientOnly>
        <TrackingMap v-if="info.pickup" :pickup="info.pickup" :driver="info.passenger" :mine="mine" label="Passenger" />
        <template #fallback><p>Loading map...</p></template>
      </ClientOnly>
    </template>
  </section>
</template>