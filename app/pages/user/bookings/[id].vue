
<script setup lang="ts">
import type { Booking, Standing } from '~/types/api'
import { useBookingService } from '~/services/bookings'

definePageMeta({
  middleware: ['auth', 'role'],
  role: 'passenger'
})

const route = useRoute()
const id = route.params.id as string
const service = useBookingService()
const auth = useAuthStore()
const config = useRuntimeConfig()

const booking = ref<Booking | null>(null)
const standing = ref<Standing>({
  strikeCount: 0,
  status: 'active',
  suspendedUntil: null
})

const loading = ref(true)
const loadError = ref('')
const banner = ref('')
const dialogError = ref('')
const busy = ref(false)
const offset = ref(0)
const now = ref(Date.now())
const dialog = ref<any>(null)

let timer: ReturnType<typeof setInterval> | undefined

async function load() {
  loading.value = true
  loadError.value = ''

  try {
    const [b, s] = await Promise.all([
      service.get(id),
      service.standing()
    ])

    booking.value = b
    standing.value = s
    offset.value = new Date(b.serverNow).getTime() - Date.now()
  } catch (e) {
    loadError.value = toApiError(e).message
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  load()

  timer = setInterval(() => {
    now.value = Date.now()
  }, 1000)
})

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})

const msLeft = computed(() =>
  booking.value?.cancelableUntil
    ? new Date(booking.value.cancelableUntil).getTime()
      - (now.value + offset.value)
    : null
)

const state = computed(() =>
  booking.value
    ? cancelState(booking.value.status, msLeft.value)
    : 'none'
)

const statusText = computed(() => {
  const status = booking.value?.status

  const labels: Record<string, string> = {
    Pending: 'Waiting for a driver to accept',
    Accepted: 'Your driver has accepted the ride',
    Declined: 'Your booking was declined',
    Cancelled: 'This booking has been cancelled',
    Completed: 'Your ride has been completed'
  }

  return status ? labels[status] ?? status : 'Loading booking'
})

const statusClass = computed(() => {
  const status = booking.value?.status

  if (status === 'Pending') return 'status-pending'
  if (status === 'Accepted') return 'status-accepted'
  if (status === 'Declined' || status === 'Cancelled') {
    return 'status-cancelled'
  }
  if (status === 'Completed') return 'status-completed'

  return 'status-default'
})

const pickupDate = computed(() => {
  if (!booking.value) return ''

  return new Date(booking.value.pickupAt).toLocaleDateString(
    'en-PH',
    {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    }
  )
})

const pickupTime = computed(() => {
  if (!booking.value) return ''

  return new Date(booking.value.pickupAt).toLocaleTimeString(
    'en-PH',
    {
      hour: 'numeric',
      minute: '2-digit'
    }
  )
})

function openDialog() {
  dialogError.value = ''
  dialog.value?.open()
}

async function confirmCancel(payload: {
  reasonCode: string
  note: string
}) {
  busy.value = true
  dialogError.value = ''

  try {
    const res = await service.cancel(id, payload)

    booking.value = res.booking
    standing.value = res.standing

    dialog.value?.close()

    if (res.standing.status === 'suspended') {
      auth.status = 'suspended'
      auth.suspendedUntil = res.standing.suspendedUntil

      await navigateTo('/account/suspended')
      return
    }

    banner.value = 'Your booking was cancelled.'

  } catch (e) {
    const err = toApiError(e)

    if (
      err.code === 'CANCEL_WINDOW_CLOSED' ||
      err.code === 'NOT_CANCELLABLE'
    ) {
      dialog.value?.close()
      banner.value = err.message
      await load()
    } else {
      dialogError.value = err.message
    }

  } finally {
    busy.value = false
  }
}

async function simulateAccept(minutesAgo: number) {
  await service.devAccept(id, minutesAgo)
  banner.value = ''
  await load()
}

async function resetWarnings() {
  standing.value = await service.devResetStanding()
}
</script>

<template>
  <main class="booking-details-page">

    <!-- BACK BUTTON -->
    <NuxtLink to="/user/bookings" class="back-link">
      <span class="back-arrow">←</span>
      <span>My rides</span>
    </NuxtLink>

    <!-- PAGE TITLE -->
    <h1 class="page-title">Ride details</h1>

    <!-- LOADING -->
    <div v-if="loading" class="message-card">
      <p>Loading booking details...</p>
    </div>

    <!-- ERROR -->
    <div v-else-if="loadError" class="message-card error-message">
      {{ loadError }}

      <button class="retry-button" @click="load">
        Try again
      </button>
    </div>

    <template v-else-if="booking">

      <!-- NOTICE BANNER -->
      <div v-if="banner" class="notice-banner" role="status">
        <AppIcon name="info" :size="19" />
        <span>{{ banner }}</span>
      </div>

      <!-- BOOKING STATUS -->
      <section class="status-banner" :class="statusClass">
        <span class="status-dot"></span>
        <strong>{{ statusText }}</strong>
      </section>

      <!-- RIDE INFORMATION CARD -->
      <section class="ride-card">

        <!-- PICKUP AND DROPOFF -->
        <div class="route-section">

          <div class="route-stop">
            <span class="route-marker pickup-marker"></span>

            <div class="route-details">
              <span class="route-label">Pickup</span>
              <strong>{{ booking.pickup }}</strong>
            </div>
          </div>

          <div class="route-connector"></div>

          <div class="route-stop">
            <span class="route-marker dropoff-marker"></span>

            <div class="route-details">
              <span class="route-label">Drop-off</span>
              <strong>{{ booking.destination }}</strong>
            </div>
          </div>

        </div>

        <div class="card-divider"></div>

        <!-- BOOKING INFORMATION -->
        <div class="ride-information">

          <div class="info-item">
            <span class="info-label">When</span>
            <strong>{{ pickupDate }}</strong>
            <strong>{{ pickupTime }}</strong>
          </div>

          <div class="info-item">
            <span class="info-label">Passengers</span>
            <strong>{{ booking.passengers }}</strong>
          </div>

          <div class="info-item">
            <span class="info-label">Ride</span>
            <strong>{{ booking.transport }}</strong>
          </div>

          <div class="info-item">
            <span class="info-label">Fare</span>
            <strong>
              <template v-if="booking.fareMin != null">
                ₱{{ booking.fareMin }}–₱{{ booking.fareMax }}
              </template>
              <template v-else>
                To be confirmed
              </template>
            </strong>
          </div>

        </div>

        <!-- DRIVER INFORMATION -->
        <template v-if="booking.driver">
          <div class="card-divider"></div>

          <div class="driver-information">
            <span class="info-label">Your driver</span>
            <strong>{{ booking.driver.name }}</strong>
            <span>
              {{ booking.driver.vehicleType }}
              · Plate {{ booking.driver.plateNumber }}
            </span>
          </div>
        </template>

        <!-- DECLINE MESSAGE -->
        <div
          v-if="booking.status === 'Declined' && booking.declineMessage"
          class="decline-message"
          role="status"
        >
          <strong>Reason for declining</strong>
          <p>{{ booking.declineMessage }}</p>
        </div>

      </section>

      <!-- CANCELLATION CARD -->
      <section class="cancellation-card">

        <div class="cancellation-heading">
          <h2>Cancellation</h2>

          <span class="warning-count">
            {{ standing.strikeCount }} of {{ MAX_STRIKES }} warnings
          </span>
        </div>

        <template v-if="state === 'open'">
          <p class="cancellation-description">
            Your request is pending. You can cancel it for free.
          </p>

          <button
            class="cancel-button"
            :disabled="busy"
            @click="openDialog"
          >
            Cancel booking
          </button>
        </template>

        <template v-else-if="state === 'window'">
          <p class="cancellation-description">
            The driver accepted your booking. You can still cancel for
            <strong>{{ formatCountdown(msLeft ?? 0) }}</strong>
            more.
          </p>

          <button
            class="cancel-button"
            :disabled="busy"
            @click="openDialog"
          >
            Cancel booking
          </button>
        </template>

        <template v-else-if="state === 'locked'">
          <p class="cancellation-description">
            Cancellation is closed because more than
            {{ CANCEL_WINDOW_MINUTES }} minutes have passed
            since the driver accepted.
          </p>

          <button class="cancel-button cancel-disabled" disabled>
            Cancellation closed
          </button>
        </template>

        <template v-else>
          <p class="cancellation-description">
            This booking can no longer be cancelled.
          </p>
        </template>

      </section>

      <!-- PAYMENT -->
      <PaymentPanel
        :booking="booking"
        @paid="load"
      />

      <!-- DRIVER TRACKING -->
      <DriverTracker :booking="booking" />

      <!-- PASSENGER LOCATION SHARING -->
      <PassengerLocationShare :booking="booking" />

      <!-- OTHER BOOKING INFORMATION -->
      <BookingExtras :booking="booking" />

      <!-- MOCK API TESTING TOOLS -->
      <section
        v-if="config.public.useMock && config.public.showDevTools"
        class="demo-controls"
      >

        <div class="demo-heading">
          <strong>Demo control</strong>
          <span>Driver actions are not part of this prototype.</span>
        </div>

        <div class="demo-buttons">

          <button
            v-if="booking.status === 'Pending'"
            @click="simulateAccept(0)"
          >
            Simulate: driver accepts
          </button>

          <button
            v-if="booking.status === 'Pending'"
            @click="simulateAccept(45)"
          >
            Simulate: accepted 45 min ago
          </button>

          <button @click="resetWarnings">
            Reset warnings
          </button>

        </div>

      </section>

      <!-- CANCELLATION DIALOG -->
      <CancelDialog
        ref="dialog"
        :strike-count="standing.strikeCount"
        :busy="busy"
        :error="dialogError"
        @confirm="confirmCancel"
      />

    </template>

  </main>
</template>

<style scoped>
.booking-details-page {
  width: 100%;
  max-width: 640px;
  margin: 0 auto;
  padding: 24px 18px 120px;
  color: #202923;
}

/* BACK BUTTON */
.back-link {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  margin-bottom: 12px;
  color: #59675f;
  text-decoration: none;
  font-size: 15px;
  font-weight: 600;
}

.back-arrow {
  display: inline-block;
  font-size: 27px;
  line-height: 1;
  font-weight: 400;
}

.back-link:hover {
  color: #17613d;
}

/* PAGE TITLE */
.page-title {
  margin: 0 0 16px;
  font-size: 34px;
  line-height: 1.2;
  font-weight: 800;
  letter-spacing: -1px;
  color: #17231c;
}

/* STATUS BANNER */
.status-banner {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 62px;
  padding: 15px 20px;
  margin-bottom: 18px;
  border-radius: 18px;
  font-size: 17px;
}

.status-dot {
  width: 9px;
  height: 9px;
  flex-shrink: 0;
  border-radius: 50%;
  background: currentColor;
}

.status-pending {
  color: #805d00;
  background: #fff3cf;
}

.status-accepted {
  color: #17613d;
  background: #dff1e6;
}

.status-cancelled {
  color: #a52c37;
  background: #fbe5e5;
}

.status-completed {
  color: #17613d;
  background: #e2f2e8;
}

.status-default {
  color: #52645a;
  background: #e9efeb;
}

/* RIDE CARD */
.ride-card {
  padding: 22px;
  margin-bottom: 18px;
  background: #ffffff;
  border: 1px solid #e0e6e1;
  border-radius: 22px;
  box-shadow: 0 3px 9px rgba(24, 49, 34, 0.04);
}

/* ROUTE */
.route-section {
  position: relative;
  padding: 0 0 2px;
}

.route-stop {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 17px;
  min-height: 61px;
}

.route-marker {
  position: relative;
  z-index: 1;
  width: 20px;
  height: 20px;
  min-width: 20px;
  margin-top: 3px;
}

.pickup-marker {
  background: #19734b;
  border: 3px solid #d9eee2;
  border-radius: 50%;
}

.dropoff-marker {
  background: #b42648;
  border: 3px solid #f7dce3;
  border-radius: 6px;
}

.route-connector {
  position: absolute;
  top: 20px;
  left: 9px;
  height: 37px;
  width: 2px;
  background: #d1dcd5;
}

.route-details {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.route-label {
  color: #829087;
  font-size: 14px;
  font-weight: 500;
}

.route-details strong {
  color: #26342c;
  font-size: 19px;
  line-height: 1.3;
  font-weight: 750;
}

/* DIVIDER */
.card-divider {
  height: 1px;
  width: 100%;
  margin: 12px 0 18px;
  background: #e0e6e1;
}

/* INFORMATION GRID */
.ride-information {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 17px 20px;
}

.info-item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 0;
}

.info-label {
  color: #7a8980;
  font-size: 14px;
  font-weight: 600;
}

.info-item strong {
  color: #202923;
  font-size: 17px;
  font-weight: 750;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

/* DRIVER INFORMATION */
.driver-information {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.driver-information strong {
  font-size: 17px;
}

.driver-information > span:last-child {
  color: #78857d;
  font-size: 14px;
}

/* DECLINE MESSAGE */
.decline-message {
  margin-top: 18px;
  padding: 13px;
  border-radius: 12px;
  background: #fbe9e9;
  color: #8a1c1c;
}

.decline-message p {
  margin: 5px 0 0;
  font-size: 14px;
}

/* CANCELLATION CARD */
.cancellation-card {
  padding: 20px;
  margin-bottom: 20px;
  background: #ffffff;
  border: 1px solid #e0e6e1;
  border-radius: 22px;
  box-shadow: 0 3px 9px rgba(24, 49, 34, 0.04);
}

.cancellation-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.cancellation-heading h2 {
  margin: 0;
  color: #253129;
  font-size: 21px;
  font-weight: 750;
}

.warning-count {
  color: #7d8982;
  font-size: 14px;
  white-space: nowrap;
}

.cancellation-description {
  margin: 19px 0;
  color: #535e57;
  font-size: 16px;
  line-height: 1.5;
}

/* CANCEL BUTTON */
.cancel-button {
  width: 100%;
  min-height: 64px;
  padding: 12px 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #ffffff;
  border: 2px solid #e8b9b9;
  border-radius: 14px;
  color: #ae302c;
  font-size: 19px;
  font-weight: 750;
  cursor: pointer;
  transition: background 0.2s ease;
}

.cancel-button:hover:not(:disabled) {
  background: #fff3f2;
}

.cancel-button:disabled,
.cancel-disabled {
  color: #8b9690;
  border-color: #dce2de;
  background: #f5f7f5;
  cursor: not-allowed;
}

/* NOTICE */
.notice-banner {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 16px;
  margin-bottom: 16px;
  border-radius: 12px;
  background: #e5f3e9;
  color: #17613d;
  font-size: 14px;
}

/* LOADING AND ERROR */
.message-card {
  padding: 25px;
  background: #ffffff;
  border-radius: 18px;
  color: #59675f;
}

.error-message {
  color: #a52c37;
}

.retry-button {
  display: block;
  margin-top: 12px;
  padding: 10px 18px;
  border: 0;
  border-radius: 10px;
  background: #17613d;
  color: #ffffff;
}

/* DEMO CONTROLS */
.demo-controls {
  margin-top: 25px;
  padding: 17px;
  border: 2px dashed #b58900;
  border-radius: 18px;
  background: #fff5d7;
  color: #634d0d;
}

.demo-heading {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.demo-heading strong {
  font-size: 16px;
}

.demo-heading span {
  font-size: 14px;
}

.demo-buttons {
  display: flex;
  flex-direction: column;
  gap: 9px;
  margin-top: 13px;
}

.demo-buttons button {
  width: 100%;
  min-height: 49px;
  padding: 10px;
  border: 1px solid #d6dcd5;
  border-radius: 12px;
  background: #ffffff;
  color: #26342c;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
}

/* MOBILE */
@media (max-width: 480px) {
  .booking-details-page {
    padding: 20px 16px 120px;
  }

  .page-title {
    font-size: 34px;
  }

  .ride-card {
    padding: 20px;
    border-radius: 20px;
  }

  .route-details strong {
    font-size: 18px;
  }

  .ride-information {
    gap: 16px 12px;
  }

  .info-item strong {
    font-size: 16px;
  }

  .cancellation-card {
    padding: 18px;
    border-radius: 20px;
  }

  .cancellation-heading h2 {
    font-size: 20px;
  }

  .cancellation-description {
    font-size: 15px;
  }

  .cancel-button {
    min-height: 60px;
    font-size: 18px;
  }
}
</style>
