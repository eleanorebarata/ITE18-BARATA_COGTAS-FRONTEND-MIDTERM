
<script setup lang="ts">
import type { Booking, DriverProfile } from '~/types/api'
import { useDriverService } from '~/services/driver'

definePageMeta({ middleware: ['auth', 'role'], role: 'driver' })

const service = useDriverService()
const config = useRuntimeConfig()
const route = useRoute()

const profile = ref<DriverProfile | null>(null)
const bookings = ref<Booking[]>([])
const loading = ref(true)
const loadError = ref('')
const banner = ref('')
const busyId = ref('')
const actualFare = ref<Record<string, number | undefined>>({})

const tab = ref<'requests' | 'schedule' | 'history'>('requests')

const validTabs = ['requests', 'schedule', 'history'] as const

watch(
  () => route.query.tab,
  value => {
    const selected = String(value || 'requests')

    tab.value = validTabs.includes(selected as typeof validTabs[number])
      ? selected as typeof tab.value
      : 'requests'
  },
  { immediate: true }
)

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

const getDayStart = (date: Date) => {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  return d
}

const getDayEnd = (date: Date) => {
  const d = getDayStart(date)
  d.setDate(d.getDate() + 1)
  return d
}

const completedRides = computed(() =>
  bookings.value.filter(b =>
    b.status === 'Completed' &&
    b.completedAt &&
    b.actualFare !== undefined
  )
)

const earningsBetween = (start: Date, end: Date) =>
  completedRides.value
    .filter(b => {
      const completed = new Date(b.completedAt!)
      return completed >= start && completed < end
    })
    .reduce((total, b) => total + (b.actualFare ?? 0), 0)

// TODAY'S EARNINGS
const todayEarnings = computed(() => {
  const today = getDayStart(new Date())
  return earningsBetween(today, getDayEnd(today))
})

// YESTERDAY'S EARNINGS
const yesterdayEarnings = computed(() => {
  const yesterday = getDayStart(new Date())
  yesterday.setDate(yesterday.getDate() - 1)

  return earningsBetween(yesterday, getDayEnd(yesterday))
})

// THIS WEEK'S EARNINGS
const weeklyEarnings = computed(() => {
  const today = getDayStart(new Date())
  const monday = new Date(today)

  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7))

  const nextMonday = new Date(monday)
  nextMonday.setDate(monday.getDate() + 7)

  return earningsBetween(monday, nextMonday)
})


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

async function accept(id: string) {
  busyId.value = id
  banner.value = ''

  try {
    await service.accept(id)
    banner.value = 'Request accepted. It is now in your Schedule.'
  } catch (e) {
    banner.value = toApiError(e).message
  } finally {
    busyId.value = ''
    await load()
  }
}

async function complete(id: string) {
  const fare = Number(actualFare.value[id])

  if (!Number.isFinite(fare) || fare <= 0) {
    banner.value = 'Please enter the actual fare collected.'
    return
  }

  busyId.value = id
  banner.value = ''

  try {
    await service.complete(id, { actualFare: fare })

    banner.value = 'Ride completed. Actual fare saved to your earnings.'

    delete actualFare.value[id]
  } catch (e) {
    banner.value = toApiError(e).message
  } finally {
    busyId.value = ''
    await load()
  }
}

const dialog = ref<any>(null)
const declineId = ref('')
const dialogError = ref('')
const dialogBusy = ref(false)

function openDecline(id: string) {
  declineId.value = id
  dialogError.value = ''
  dialog.value?.open()
}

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

async function verify() {
  profile.value = await service.devVerify()
}

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-PH', {
    dateStyle: 'medium',
    timeStyle: 'short'
  })
</script>

<template>
  <main class="page driver-request-page">

    <!-- DRIVER WORKSPACE HEADER -->
    <section class="driver-welcome-card">
      <p class="eyebrow">Driver workspace</p>

      <h1>Good day, {{ profile?.name ?? 'driver' }}</h1>

      <p class="driver-welcome-description">
        Manage your ride requests and keep track of your trips.
      </p>
    </section>

    <!-- LOADING -->
    <p v-if="loading">
      Loading...
    </p>

    <!-- ERROR -->
    <div v-else-if="loadError" class="driver-error" role="alert">
      {{ loadError }}

      <button type="button" @click="load">
        Try again
      </button>
    </div>

    <template v-else-if="profile">




      <!-- PLATE VERIFICATION -->
      <p
        v-if="!profile.plateVerified"
        class="driver-warning"
        role="status"
      >
        Your plate number is waiting for administrator verification.
        You cannot accept requests yet.
      </p>

      <!-- SUCCESS / ACTION MESSAGE -->
      <p
        v-if="banner"
        class="driver-success"
        role="status"
      >
        {{ banner }}
      </p>

      <!-- BOOKINGS SECTION -->
      <section class="driver-rides-section">

        <header class="driver-rides-header">
          <div>
            <p class="eyebrow">Your rides</p>

            <h2>
              {{ tab === 'requests'
                ? 'Ride requests'
                : tab === 'schedule'
                  ? 'Your schedule'
                  : 'Ride history'
              }}
            </h2>

            <p>
              {{ tab === 'requests'
                ? 'Review incoming passenger requests.'
                : tab === 'schedule'
                  ? 'Manage your accepted rides.'
                  : 'View your previous rides.'
              }}
            </p>
          </div>

          <span class="driver-record-count">
            {{ shown.length }}
            {{ shown.length === 1 ? 'record' : 'records' }}
          </span>
        </header>

        <!-- EMPTY STATE -->
        <div v-if="!shown.length" class="driver-empty-state">
          <div class="driver-empty-line"></div>

          <h3>{{ emptyText[tab] }}</h3>

          <p>
            {{ tab === 'requests'
              ? 'New passenger requests will appear here.'
              : tab === 'schedule'
                ? 'Your accepted rides will appear here.'
                : 'Your completed and cancelled rides will appear here.'
            }}
          </p>
        </div>

        <!-- BOOKING CARDS -->
        <div v-else class="driver-bookings-grid">

          <article
            v-for="b in shown"
            :key="b.id"
            class="card booking-card"
          >

            <!-- BOOKING HEADER -->
            <div class="booking-header">
              <span class="meta">{{ b.transport }}</span>
              <StatusBadge :status="b.status" />
            </div>

            <!-- ROUTE -->
            <div class="booking-route-section">
              <span class="booking-label">RIDE ROUTE</span>

              <h3>
                {{ b.pickup }} &rarr; {{ b.destination }}
              </h3>
            </div>

            <!-- BOOKING DETAILS -->
            <div class="booking-details">

              <div class="booking-detail-row">
                <span>Pickup time</span>
                <strong>{{ when(b.pickupAt) }}</strong>
              </div>

              <div class="booking-detail-row">
                <span>Passengers</span>
                <strong>{{ b.passengers }} passenger(s)</strong>
              </div>

              <div
                v-if="b.passengerName"
                class="booking-detail-row"
              >
                <span>Passenger</span>
                <strong>{{ b.passengerName }}</strong>
              </div>

              <div
                v-if="b.fareMin"
                class="booking-detail-row"
              >
                <span>Estimated fare</span>
                <strong>
                  &#8369;{{ b.fareMin }}&ndash;&#8369;{{ b.fareMax }}
                </strong>
              </div>

              <div class="booking-detail-row">
                <span>Payment</span>
                <strong>
                  {{ b.paymentMethod === 'online' ? 'GCash' : 'Cash' }}<template v-if="b.paymentMethod === 'online'"> &middot; {{ b.paymentStatus ?? 'Unpaid' }}</template>
                </strong>
              </div>

            </div>

         <PaymentConfirm v-if="tab !== 'requests'" :booking="b" @done="load" />

            <!-- REPORT PASSENGER -->
            <div
              v-if="tab !== 'requests' && b.driver"
              class="booking-report-action"
            >
              <ReportButton
                :booking-id="b.id"
                target-type="passenger"
                label="Report passenger"
              />
            </div>

            <!-- REQUEST ACTIONS -->
            <div
              v-if="tab === 'requests'"
              class="card-actions"
            >
              <button
                type="button"
                class="btn-primary"
                :disabled="!profile.plateVerified || busyId === b.id"
                @click="accept(b.id)"
              >
                {{ busyId === b.id ? 'Working...' : 'Accept' }}
              </button>

              <button
                type="button"
                :disabled="busyId === b.id"
                @click="openDecline(b.id)"
              >
                Decline
              </button>
            </div>

            <!-- PASSENGER LIVE LOCATION -->
            <PassengerTracker
              v-if="tab === 'schedule'"
              :booking="b"
            />

            <!-- SCHEDULE ACTIONS -->
          <!-- SCHEDULE ACTIONS -->
<div
  v-if="tab === 'schedule'"
  class="card-actions"
>
  <div class="actual-fare-input">
    <label :for="`fare-${b.id}`">
      Actual fare collected (₱)
    </label>

    <input
      :id="`fare-${b.id}`"
      v-model.number="actualFare[b.id]"
      type="number"
      min="1"
      step="0.01"
      placeholder="Enter actual fare"
    />
  </div>

  <button
    type="button"
    class="btn-primary"
    :disabled="busyId === b.id"
    @click="complete(b.id)"
  >
    {{ busyId === b.id ? 'Saving...' : 'Mark as completed' }}
  </button>
</div>

          </article>
        </div>
      </section>

      <!-- DRIVER LOCATION SHARING -->
      <DriverLocationShare
        :has-active-ride="schedule.length > 0"
      />

      <!-- DEVELOPMENT TOOLS -->
      <section
        v-if="config.public.useMock && config.public.showDevTools"
        class="testing-tools"
      >
        <strong>Testing tools (mock only)</strong>

        <div style="margin-top: 8px">
          <button
            :disabled="profile.plateVerified"
            @click="verify"
          >
            Pretend the admin verified my plate
          </button>
        </div>
      </section>

      <!-- DECLINE DIALOG -->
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
