<script setup lang="ts">
import type { Booking } from '~/types/api'
import type { PassengerTrackingInfo } from '~/services/tracking'
import { useTrackingService } from '~/services/tracking'

const props = defineProps<{ booking: Booking }>()

const service = useTrackingService()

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
</script>

<template>
  <section v-if="booking.status === 'Accepted'" class="card" style="margin-top: 16px">
    <h2 style="margin-top: 0; font-size: 18px">Passenger location</h2>
    <p class="meta">{{ booking.passengerName ?? 'Passenger' }} &middot; pickup at {{ booking.pickup }}</p>

    <p v-if="error" role="alert" style="color: #8a1c1c">{{ error }}</p>
    <p v-else-if="!info">Loading...</p>

    <template v-else>
      <p v-if="!info.passenger" role="status">Waiting for the passenger to share their location.</p>
      <p v-else-if="stale" role="status" style="background: #fdf3cc; padding: 12px; border-radius: 8px">
        The passenger's location was last updated {{ age }} seconds ago, so it may be out of date.
      </p>
      <p v-else-if="distance !== null" role="status">
        The passenger is about {{ formatDistance(distance) }} from the pickup point (straight-line distance).
      </p>

      <ClientOnly>
        <TrackingMap v-if="info.pickup" :pickup="info.pickup" :driver="info.passenger" label="Passenger" />
        <template #fallback><p>Loading map...</p></template>
      </ClientOnly>
    </template>
  </section>
</template>