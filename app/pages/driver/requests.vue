
<script setup lang="ts">
import type { Booking, DriverProfile } from '~/types/api'
import { useDriverService } from '~/services/driver'

definePageMeta({
  layout: 'driver',
  middleware: ['auth', 'role'],
  role: 'driver'
})

const service = useDriverService()
const config = useRuntimeConfig()

const profile = ref<DriverProfile | null>(null)
const bookings = ref<Booking[]>([])
const loading = ref(true)
const loadError = ref('')
const banner = ref('')
const busyId = ref('')
const tab = ref<'requests' | 'schedule' | 'history'>('requests')

const dialog = ref<any>(null)
const declineId = ref('')
const dialogError = ref('')
const dialogBusy = ref(false)

// Load driver profile and bookings
async function load() {
  try {
    const [p, b] = await Promise.all([
      service.profile(),
      service.bookings()
    ])

    profile.value = p
    bookings.value = b
    loadError.value = ''
  } catch (e) {
    loadError.value = toApiError(e).message
  } finally {
    loading.value = false
  }
}

onMounted(load)

// Filter bookings by status
const requests = computed(() =>
  bookings.value.filter(b => b.status === 'Pending')
)

const schedule = computed(() =>
  bookings.value.filter(b => b.status === 'Accepted')
)

const history = computed(() =>
  bookings.value.filter(b =>
    ['Completed', 'Declined', 'Cancelled'].includes(b.status)
  )
)

const tabLabels = {
  requests: 'Requests',
  schedule: 'Schedule',
  history: 'History'
} as const

const counts = computed(() => ({
  requests: requests.value.length,
  schedule: schedule.value.length,
  history: history.value.length
}))

const shown = computed(() => ({
  requests: requests.value,
  schedule: schedule.value,
  history: history.value
})[tab.value])

const emptyText = {
  requests: 'No pending requests right now.',
  schedule: 'No accepted rides yet.',
  history: 'Nothing in your history yet.'
}

// Refresh bookings
async function refresh() {
  loading.value = true
  await load()
}

// Accept passenger request
async function accept(id: string) {
  busyId.value = id
  banner.value = ''

  try {
    await service.accept(id)

    banner.value =
      'Request accepted. It is now in your Schedule.'
  } catch (e) {
    banner.value = toApiError(e).message
  } finally {
    await load()
    busyId.value = ''
  }
}

// Complete scheduled ride
async function complete(id: string) {
  busyId.value = id
  banner.value = ''

  try {
    await service.complete(id)
    banner.value = 'Ride marked as completed.'
  } catch (e) {
    banner.value = toApiError(e).message
  } finally {
    await load()
    busyId.value = ''
  }
}

// Open decline confirmation
function openDecline(id: string) {
  declineId.value = id
  dialogError.value = ''
  dialog.value?.open()
}

// Confirm decline request
async function confirmDecline(payload: {
  reasonCode: string
  note: string
}) {
  dialogBusy.value = true
  dialogError.value = ''

  try {
    await service.decline(declineId.value, payload)

    dialog.value?.close()
    banner.value = 'Request declined.'

    await load()
  } catch (e) {
    const err = toApiError(e)

    if (err.code === 'NOT_PENDING') {
      dialog.value?.close()
      banner.value = err.message

      await load()
    } else {
      dialogError.value = err.message
    }
  } finally {
    dialogBusy.value = false
  }
}

// Mock plate verification
async function verify() {
  banner.value = ''

  try {
    profile.value = await service.devVerify()
    banner.value = 'Plate number successfully verified.'
  } catch (e) {
    banner.value = toApiError(e).message
  }
}

// Format booking date and time
const when = (iso: string) =>
  new Date(iso).toLocaleString('en-PH', {
    dateStyle: 'medium',
    timeStyle: 'short'
  })
</script>

<template>
  <main class="driver-dashboard">

    <!-- Welcome Banner -->
    <section class="driver-welcome">
      <div class="welcome-content">
        <p class="welcome-eyebrow">
          DRIVER WORKSPACE
        </p>

        <h1>
          Good day, {{ profile?.name ?? 'Driver' }}!
        </h1>

        <p class="welcome-description">
          Manage your ride requests and scheduled trips.
        </p>
      </div>
    </section>

    <!-- Loading State -->
    <div
      v-if="loading"
      class="state-card"
      role="status"
    >
      <span
        class="loading-spinner"
        aria-hidden="true"
      ></span>

      <p>Loading your ride requests...</p>
    </div>

    <!-- Error State -->
    <div
      v-else-if="loadError"
      class="error-card"
      role="alert"
    >
      <h3>Unable to load requests</h3>

      <p>{{ loadError }}</p>

      <button
        type="button"
        class="action-primary"
        @click="refresh"
      >
        Try again
      </button>
    </div>

    <template v-else-if="profile">

      <!-- Plate Verification Notice -->
      <div
        v-if="!profile.plateVerified"
        class="verification-notice"
        role="status"
      >
        <AppIcon name="flag" :size="22" />

        <div>
          <strong>Plate verification pending</strong>

          <p>
            Your plate number is waiting for administrator
            verification. You cannot accept requests yet.
          </p>
        </div>
      </div>

      <!-- Feedback Message -->
      <div
        v-if="banner"
        class="feedback-banner"
        role="status"
        aria-live="polite"
      >
        <span>{{ banner }}</span>

        <button
          type="button"
          aria-label="Dismiss message"
          @click="banner = ''"
        >
          <AppIcon name="close" :size="18" />
        </button>
      </div>

      <!-- Dashboard Statistics -->
      <section
        class="stats-grid"
        aria-label="Booking summary"
      >

        <!-- Pending Requests -->
        <button
          type="button"
          class="stat-card"
          :aria-pressed="tab === 'requests'"
          @click="tab = 'requests'"
        >
          <span class="stat-icon pending-icon">
            <AppIcon name="inbox" :size="24" />
          </span>

          <div class="stat-details">
            <span>Pending requests</span>
            <strong>{{ counts.requests }}</strong>
          </div>
        </button>

        <!-- Scheduled Rides -->
        <button
          type="button"
          class="stat-card"
          :aria-pressed="tab === 'schedule'"
          @click="tab = 'schedule'"
        >
          <span class="stat-icon schedule-icon">
            <AppIcon name="calendar" :size="24" />
          </span>

          <div class="stat-details">
            <span>Scheduled rides</span>
            <strong>{{ counts.schedule }}</strong>
          </div>
        </button>

        <!-- Ride History -->
        <button
          type="button"
          class="stat-card"
          :aria-pressed="tab === 'history'"
          @click="tab = 'history'"
        >
          <span class="stat-icon history-icon">
            <AppIcon name="grid" :size="24" />
          </span>

          <div class="stat-details">
            <span>Ride history</span>
            <strong>{{ counts.history }}</strong>
          </div>
        </button>
      </section>

      <!-- Ride Management -->
      <section class="booking-section">

        <!-- Section Header -->
        <div class="section-heading">
          <div>
            <h2>Ride management</h2>

            <p>
              View and manage your campus rides.
            </p>
          </div>

          <button
            type="button"
            class="refresh-button"
            :disabled="loading || !!busyId || dialogBusy"
            @click="refresh"
          >
            Refresh
          </button>
        </div>

        <!-- Booking Tabs -->
        <div
          class="booking-tabs"
          role="group"
          aria-label="Filter bookings"
        >
          <button
            v-for="(label, key) in tabLabels"
            :key="key"
            type="button"
            :aria-pressed="tab === key"
            :class="{ active: tab === key }"
            @click="tab = key as typeof tab"
          >
            {{ label }}

            <span class="tab-count">
              {{ counts[key] }}
            </span>
          </button>
        </div>

        <!-- Empty State -->
        <div
          v-if="!shown.length"
          class="state-card"
        >
          <span class="empty-icon">
            <AppIcon name="inbox" :size="32" />
          </span>

          <h3>No rides to display</h3>

          <p>{{ emptyText[tab] }}</p>
        </div>

        <!-- Booking List -->
        <div v-else class="booking-list">

          <article
            v-for="b in shown"
            :key="b.id"
            class="ride-card"
          >

            <!-- Booking Header -->
            <div class="ride-header">
              <div class="booking-reference">
                <span>Booking #{{ b.id }}</span>

                <strong>{{ b.transport }}</strong>
              </div>

              <StatusBadge :status="b.status" />
            </div>

            <!-- Pickup and Destination -->
            <div class="route-details">

              <div class="route-point">
                <span
                  class="pickup-dot"
                  aria-hidden="true"
                ></span>

                <div>
                  <small>Pickup location</small>

                  <strong>{{ b.pickup }}</strong>
                </div>
              </div>

              <div
                class="route-connector"
                aria-hidden="true"
              ></div>

              <div class="route-point">
                <span
                  class="destination-dot"
                  aria-hidden="true"
                ></span>

                <div>
                  <small>Destination</small>

                  <strong>{{ b.destination }}</strong>
                </div>
              </div>
            </div>

            <!-- Booking Date and Passengers -->
            <div class="ride-meta">
              <span>
                <AppIcon name="calendar" :size="16" />

                {{ when(b.pickupAt) }}
              </span>

              <span>
                <AppIcon name="users" :size="16" />

                {{ b.passengers }} passenger(s)
              </span>
            </div>

            <!-- Passenger and Fare Details -->
            <div
              v-if="b.passengerName || b.fareMin != null"
              class="ride-information"
            >
              <div
                v-if="b.passengerName"
                class="information-box"
              >
                <small>PASSENGER</small>

                <strong>{{ b.passengerName }}</strong>
              </div>

              <div
                v-if="b.fareMin != null"
                class="information-box fare-box"
              >
                <small>ESTIMATED FARE</small>

                <strong>
                  ₱{{ b.fareMin }}

                  <template
                    v-if="
                      b.fareMax != null &&
                      b.fareMax !== b.fareMin
                    "
                  >
                    – ₱{{ b.fareMax }}
                  </template>
                </strong>
              </div>
            </div>

            <!-- Pending Request Actions -->
            <div
              v-if="tab === 'requests'"
              class="ride-actions"
            >
              <button
                type="button"
                class="action-primary"
                :disabled="
                  !profile.plateVerified ||
                  !!busyId ||
                  dialogBusy
                "
                @click="accept(b.id)"
              >
                {{
                  busyId === b.id
                    ? 'Processing...'
                    : 'Accept request'
                }}
              </button>

              <button
                type="button"
                class="action-danger"
                :disabled="!!busyId || dialogBusy"
                @click="openDecline(b.id)"
              >
                Decline request
              </button>
            </div>

            <!-- Scheduled Ride Actions -->
            <div
              v-else-if="tab === 'schedule'"
              class="ride-actions"
            >
              <button
                type="button"
                class="action-primary"
                :disabled="!!busyId || dialogBusy"
                @click="complete(b.id)"
              >
                {{
                  busyId === b.id
                    ? 'Processing...'
                    : 'Mark as completed'
                }}
              </button>
            </div>

            <!-- Report Passenger -->
            <div
              v-if="tab !== 'requests' && b.driver"
              class="report-section"
            >
              <ReportButton
                :booking-id="b.id"
                target-type="passenger"
                label="Report passenger"
              />
            </div>
          </article>
        </div>
      </section>

      <!-- Existing Driver Location Component -->
      <DriverLocationShare
        :has-active-ride="schedule.length > 0"
      />

      <!-- Development Testing Tools -->
      <section
        v-if="
          config.public.useMock &&
          config.public.showDevTools
        "
        class="testing-tools"
      >
        <strong>Testing tools (mock only)</strong>

        <p>
          Use this to test driver plate verification
          during development.
        </p>

        <button
          type="button"
          class="refresh-button"
          :disabled="profile.plateVerified"
          @click="verify"
        >
          {{
            profile.plateVerified
              ? 'Plate already verified'
              : 'Pretend the admin verified my plate'
          }}
        </button>
      </section>

      <!-- Decline Confirmation Dialog -->
      <ReasonDialog
        ref="dialog"
        title="Decline this request?"
        intro="The passenger will see a short, friendly message based on your reason. Please choose an honest reason."
        :reasons="declineReasons"
        confirm-label="Decline request"
        :busy="dialogBusy"
        :error="dialogError"
        @confirm="confirmDecline"
      />
    </template>
  </main>
</template>

<style scoped>
/* ========================================
   CSU DESIGN SYSTEM
======================================== */

.driver-dashboard {
  --green: #1b6b3a;
  --green-dark: #14522c;
  --green-light: #e6f2ea;
  --gold: #f2b705;
  --gold-light: #fdf3cc;
  --maroon: #8a1c1c;
  --maroon-light: #f8e6e6;
  --canvas: #f7f8f6;
  --white: #ffffff;
  --ink: #1f2937;
  --ink-soft: #4b5563;
  --border: #e0e5e1;

  width: 100%;
  min-width: 0;
  padding: 8px 16px 32px;
  box-sizing: border-box;
  color: var(--ink);
  font-family: 'Inter', sans-serif;
}

/* ========================================
   WELCOME BANNER
======================================== */

.driver-welcome {
  position: relative;
  overflow: hidden;
  padding: 28px;
  margin-bottom: 24px;
  border-radius: 16px;
  background: var(--green);
  color: var(--white);
}

.driver-welcome::after {
  content: '';
  position: absolute;
  top: -80px;
  right: -40px;
  width: 240px;
  height: 240px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.05);
  pointer-events: none;
}

.welcome-content {
  position: relative;
  z-index: 1;
}

.welcome-eyebrow {
  margin: 0 0 8px;
  color: var(--gold);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 1px;
}

.driver-welcome h1 {
  margin: 0 0 8px;
  color: var(--white);
  font-family: 'Poppins', sans-serif;
  font-size: clamp(22px, 3vw, 28px);
  font-weight: 700;
  overflow-wrap: anywhere;
}

.welcome-description {
  margin: 0;
  color: var(--white);
  font-size: 14px;
  line-height: 1.6;
}

/* ========================================
   DASHBOARD STATISTICS
======================================== */

.stats-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 28px;
}

.stat-card {
  display: flex;
  align-items: center;
  gap: 16px;
  min-width: 0;
  min-height: 100px;
  padding: 20px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--white);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.2s ease;
}

.stat-card:hover,
.stat-card[aria-pressed='true'] {
  border-color: var(--green);
}

.stat-icon {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  flex-shrink: 0;
  border-radius: 12px;
}

.pending-icon {
  background: var(--gold-light);
  color: #795d00;
}

.schedule-icon {
  background: var(--green-light);
  color: var(--green);
}

.history-icon {
  background: #eef0f3;
  color: var(--ink-soft);
}

.stat-details {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 4px;
}

.stat-details span {
  font-size: 13px;
  color: var(--ink-soft);
}

.stat-details strong {
  font-family: 'Poppins', sans-serif;
  font-size: 28px;
  font-weight: 700;
  color: var(--ink);
}

/* ========================================
   SECTION HEADING
======================================== */

.section-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.section-heading h2 {
  margin: 0 0 4px;
  font-family: 'Poppins', sans-serif;
  font-size: 22px;
  font-weight: 600;
  color: var(--ink);
}

.section-heading p {
  margin: 0;
  font-size: 14px;
  color: var(--ink-soft);
}

/* ========================================
   BOOKING TABS
======================================== */

.booking-tabs {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 4px;
  padding: 5px;
  margin-bottom: 20px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--white);
}

.booking-tabs button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  min-width: 0;
  padding: 8px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--ink-soft);
  font-family: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

.booking-tabs button:hover {
  background: var(--canvas);
}

.booking-tabs button.active {
  background: var(--green-light);
  color: var(--green);
}

.tab-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  padding: 2px 5px;
  border-radius: 20px;
  background: #eef0f3;
  font-size: 11px;
}

.booking-tabs button.active .tab-count {
  background: var(--green);
  color: var(--white);
}

/* ========================================
   RIDE CARDS
======================================== */

.booking-list {
  display: grid;
  gap: 16px;
}

.ride-card {
  min-width: 0;
  padding: 24px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--white);
  box-shadow: 0 2px 8px rgba(31, 41, 55, 0.04);
}

.ride-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 20px;
}

.booking-reference {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 4px;
}

.booking-reference span {
  color: var(--ink-soft);
  font-size: 11px;
  text-transform: uppercase;
  overflow-wrap: anywhere;
}

.booking-reference strong {
  color: var(--green);
  font-size: 13px;
}

/* ========================================
   PICKUP AND DESTINATION
======================================== */

.route-details {
  margin-bottom: 20px;
}

.route-point {
  display: flex;
  align-items: center;
  gap: 12px;
}

.route-point > div {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 4px;
}

.route-point small {
  color: var(--ink-soft);
  font-size: 12px;
}

.route-point strong {
  font-size: 16px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.pickup-dot,
.destination-dot {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
  border-radius: 50%;
  box-sizing: border-box;
}

.pickup-dot {
  border: 3px solid var(--green);
  background: var(--white);
}

.destination-dot {
  border: 3px solid var(--maroon);
  background: var(--white);
}

.route-connector {
  width: 2px;
  height: 20px;
  margin: 3px 0 3px 6px;
  background: #c8d1cb;
}

/* ========================================
   BOOKING METADATA
======================================== */

.ride-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  padding: 12px 0;
  border-top: 1px solid var(--border);
  color: var(--ink-soft);
  font-size: 13px;
}

.ride-meta span {
  display: flex;
  align-items: center;
  gap: 6px;
}

/* ========================================
   PASSENGER AND FARE INFORMATION
======================================== */

.ride-information {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin: 12px 0 20px;
}

.information-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  padding: 14px;
  border-radius: 8px;
  background: var(--canvas);
}

.information-box:only-child {
  grid-column: 1 / -1;
}

.information-box small {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.5px;
  color: var(--ink-soft);
}

.information-box strong {
  font-size: 15px;
  overflow-wrap: anywhere;
}

.fare-box {
  background: var(--gold-light);
}

.fare-box small {
  color: #795d00;
}

.fare-box strong {
  font-size: 18px;
}

/* ========================================
   ACTION BUTTONS
======================================== */

.ride-actions {
  display: flex;
  gap: 12px;
}

.action-primary,
.action-danger,
.refresh-button {
  min-height: 44px;
  padding: 12px 20px;
  border: 1px solid transparent;
  border-radius: 8px;
  font-family: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  box-sizing: border-box;
}

.ride-actions button {
  flex: 1;
}

.action-primary {
  background: var(--green);
  color: var(--white);
}

.action-primary:hover:not(:disabled) {
  background: var(--green-dark);
}

.action-danger {
  border-color: var(--maroon);
  background: var(--white);
  color: var(--maroon);
}

.action-danger:hover:not(:disabled) {
  background: var(--maroon-light);
}

.refresh-button {
  border-color: var(--green);
  background: var(--white);
  color: var(--green);
}

.refresh-button:hover:not(:disabled) {
  background: var(--green-light);
}

button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

button:focus-visible {
  outline: 2px solid var(--green);
  outline-offset: 3px;
}

.report-section {
  padding-top: 16px;
}

/* ========================================
   PLATE VERIFICATION
======================================== */

.verification-notice {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 16px;
  margin-bottom: 20px;
  border: 1px solid #e8ce75;
  border-radius: 12px;
  background: var(--gold-light);
  color: #624c00;
}

.verification-notice p {
  margin: 6px 0 0;
  font-size: 14px;
  line-height: 1.6;
}

/* ========================================
   FEEDBACK MESSAGE
======================================== */

.feedback-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  margin-bottom: 20px;
  border-radius: 8px;
  background: var(--green-light);
  color: var(--green-dark);
}

.feedback-banner button {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: inherit;
  cursor: pointer;
}

/* ========================================
   LOADING AND EMPTY STATES
======================================== */

.state-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  min-height: 200px;
  padding: 32px 16px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--white);
  text-align: center;
}

.state-card h3 {
  margin: 0;
  font-family: 'Poppins', sans-serif;
  font-size: 18px;
}

.state-card p {
  margin: 0;
  color: var(--ink-soft);
  font-size: 14px;
}

.empty-icon {
  display: grid;
  place-items: center;
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: var(--green-light);
  color: var(--green);
}

.loading-spinner {
  width: 32px;
  height: 32px;
  border: 3px solid var(--green-light);
  border-top-color: var(--green);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

/* ========================================
   ERROR STATE
======================================== */

.error-card {
  padding: 24px;
  border: 1px solid var(--maroon);
  border-radius: 12px;
  background: var(--maroon-light);
  color: var(--maroon);
}

.error-card h3 {
  margin-top: 0;
}

/* ========================================
   DEVELOPMENT TESTING TOOLS
======================================== */

.testing-tools {
  padding: 20px;
  margin-top: 24px;
  border: 2px dashed #b58900;
  border-radius: 12px;
  background: var(--white);
}

.testing-tools p {
  color: var(--ink-soft);
  font-size: 14px;
}

/* ========================================
   TABLET RESPONSIVENESS
======================================== */

@media (max-width: 1100px) {
  .stat-card {
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
    padding: 16px;
  }
}

/* ========================================
   MOBILE RESPONSIVENESS
======================================== */

@media (max-width: 767px) {
  .driver-dashboard {
    padding: 4px 8px 24px;
  }

  .driver-welcome {
    padding: 20px;
    margin-bottom: 16px;
  }

  .stats-grid {
    gap: 8px;
    margin-bottom: 24px;
  }

  .stat-card {
    padding: 12px;
  }

  .stat-icon {
    width: 36px;
    height: 36px;
    border-radius: 8px;
  }

  .stat-details span {
    font-size: 11px;
  }

  .stat-details strong {
    font-size: 24px;
  }

  .section-heading h2 {
    font-size: 18px;
  }

  .section-heading p {
    font-size: 12px;
  }

  .booking-tabs button {
    gap: 4px;
    padding: 6px 4px;
    font-size: 12px;
  }

  .ride-card {
    padding: 16px;
  }

  .ride-actions {
    flex-direction: column;
  }

  .ride-actions button {
    width: 100%;
  }

  .ride-information {
    grid-template-columns: 1fr;
  }
}

/* ========================================
   SMALL MOBILE DEVICES
======================================== */

@media (max-width: 359px) {
  .stats-grid {
    grid-template-columns: 1fr;
  }

  .stat-card {
    flex-direction: row;
    align-items: center;
    min-height: 72px;
  }

  .booking-tabs button {
    flex-direction: column;
  }

  .section-heading {
    align-items: flex-start;
  }

  .refresh-button {
    padding: 10px 12px;
  }
}

/* ========================================
   ACCESSIBILITY
======================================== */

@media (prefers-reduced-motion: reduce) {
  .loading-spinner {
    animation: none;
  }

  .stat-card {
    transition: none;
  }
}
</style>
