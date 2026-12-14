<script setup lang="ts">
import { useBookingService } from '~/services/bookings'

definePageMeta({
  middleware: ['auth', 'role'],
  role: 'passenger'
})

const service = useBookingService()

const {
  data: bookings,
  pending,
  error
} = await useAsyncData(
  'my-bookings',
  () => service.list(),
  { server: false }
)

/* =========================================
   ACTIVITY FILTERS
========================================= */

type ActivityTab = 'all' | 'upcoming' | 'completed'

const tab = ref<ActivityTab>('all')

const tabs: {
  key: ActivityTab
  label: string
}[] = [
  { key: 'all', label: 'All' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'completed', label: 'Completed' }
]

const groups = computed(() => {
  const all = [...(bookings.value ?? [])].sort(
    (a, b) =>
      new Date(b.pickupAt).getTime() -
      new Date(a.pickupAt).getTime()
  )

  return {
    all,

    upcoming: all.filter(
      b =>
        b.status === 'Pending' ||
        b.status === 'Accepted'
    ),

    completed: all.filter(
      b => b.status === 'Completed'
    )
  }
})

const shown = computed(() =>
  groups.value[tab.value]
)

/* =========================================
   DATE AND TIME FORMATTING
========================================= */

function when(iso: string) {
  const date = new Date(iso)
  const today = new Date()

  if (Number.isNaN(date.getTime())) {
    return 'Date unavailable'
  }

  const isToday =
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate()

  const time = date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  })

  if (isToday) {
    return `Today, ${time}`
  }

  const formattedDate = date.toLocaleDateString(
    'en-US',
    {
      month: 'short',
      day: 'numeric',
      ...(date.getFullYear() !== today.getFullYear()
        ? { year: 'numeric' as const }
        : {})
    }
  )

  return `${formattedDate}, ${time}`
}

/* =========================================
   BOOKING STATUS
========================================= */

function statusClass(status: string) {
  switch (status.toLowerCase()) {
    case 'pending':
      return 'status-pending'

    case 'accepted':
      return 'status-accepted'

    case 'completed':
      return 'status-completed'

    case 'cancelled':
    case 'canceled':
      return 'status-cancelled'

    case 'declined':
      return 'status-declined'

    default:
      return 'status-default'
  }
}

function statusLabel(status: string) {
  if (status === 'Cancelled') {
    return 'Canceled'
  }

  return status
}

/* =========================================
   EMPTY STATE
========================================= */

const emptyMessage = computed(() => {
  if (tab.value === 'upcoming') {
    return 'You have no upcoming rides.'
  }

  if (tab.value === 'completed') {
    return 'You have no completed rides yet.'
  }

  return 'You have no rides yet.'
})
</script>

<template>
  <main class="page activity-page">

    <!-- =====================================
         PAGE HEADING
    ====================================== -->

    <header class="activity-heading">

      <p class="activity-eyebrow">
        My activity
      </p>

      <h1>Manage your rides</h1>

      <p class="activity-description">
        Review its latest status.
      </p>

    </header>

    <!-- =====================================
         ACTIVITY FILTERS
    ====================================== -->

    <div
      class="activity-tabs"
      role="group"
      aria-label="Filter rides"
    >
      <button
        v-for="item in tabs"
        :key="item.key"
        type="button"
        class="activity-tab"
        :class="{
          'is-active': tab === item.key
        }"
        :aria-pressed="tab === item.key"
        @click="tab = item.key"
      >
        {{ item.label }}
      </button>
    </div>

    <!-- =====================================
         LOADING STATE
    ====================================== -->

    <div
      v-if="pending"
      class="activity-message"
      role="status"
    >
      <span class="loading-spinner"></span>

      <p>Loading your rides...</p>
    </div>

    <!-- =====================================
         ERROR STATE
    ====================================== -->

    <div
      v-else-if="error"
      class="activity-error"
      role="alert"
    >
      {{ toApiError(error).message }}
    </div>

    <!-- =====================================
         EMPTY STATE
    ====================================== -->

    <div
      v-else-if="!shown.length"
      class="activity-message empty-state"
    >
      <div class="empty-icon">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.7"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <rect
            x="3"
            y="5"
            width="18"
            height="16"
            rx="3"
          />

          <path d="M16 3v4M8 3v4M3 10h18" />

          <path d="M9 15h6" />
        </svg>
      </div>

      <h2>No rides to show</h2>

      <p>{{ emptyMessage }}</p>
    </div>

    <!-- =====================================
         RIDE CARDS
    ====================================== -->

    <section
      v-else
      class="activity-list"
      aria-label="Your rides"
    >
      <NuxtLink
        v-for="b in shown"
        :key="b.id"
        :to="`/user/bookings/${b.id}`"
        class="ride-card"
      >

        <!-- RIDE INFORMATION -->

        <div class="ride-content">

          <!-- PICKUP AND DESTINATION -->

          <h2 class="ride-route">
            {{ b.pickup }}
            <span class="route-arrow">&rarr;</span>
            {{ b.destination }}
          </h2>

          <!-- DATE AND TIME -->

          <p class="ride-date">
            {{ when(b.pickupAt) }}
          </p>

          <!-- BOOKING STATUS -->

          <span
            class="ride-status"
            :class="statusClass(b.status)"
          >
            {{ statusLabel(b.status) }}
          </span>

        </div>

        <!-- RIGHT CHEVRON -->

        <svg
          class="ride-chevron"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="m9 18 6-6-6-6" />
        </svg>

      </NuxtLink>
    </section>

  </main>
</template>

<style scoped>

/* =========================================
   DESIGN TOKENS
========================================= */

.activity-page {
  --activity-green: #17613d;
  --activity-green-dark: #104c2e;
  --activity-text: #17251d;
  --activity-muted: #68736d;
  --activity-border: #e8ede8;

  --title-size: 32px;
  --section-size: 22px;
  --card-title-size: 18px;
  --body-size: 16px;
  --secondary-size: 14px;
  --caption-size: 12px;

  width: 100% !important;
  max-width: 840px !important;

  margin: 0 auto !important;
  padding: 24px 24px 40px !important;

  color: var(--activity-text);

  font-family: inherit;
  font-size: var(--body-size);
  line-height: 1.5;

  box-sizing: border-box;
}

.activity-page *,
.activity-page *::before,
.activity-page *::after {
  box-sizing: border-box;
}

/* =========================================
   PAGE HEADING
========================================= */

.activity-heading {
  margin: 0 0 24px;
}

.activity-eyebrow {
  margin: 0 0 6px !important;

  color: var(--activity-green);

  font-size: var(--caption-size);
  font-weight: 750;

  line-height: 1.5;
  letter-spacing: 1px;

  text-transform: uppercase;
}

.activity-heading h1 {
  margin: 0 0 8px !important;

  color: var(--activity-text);

  font-size: var(--title-size) !important;
  font-weight: 750;

  line-height: 1.25;
  letter-spacing: normal;
}

.activity-description {
  margin: 0 !important;

  color: var(--activity-muted);

  font-size: var(--body-size);
  font-weight: 400;

  line-height: 1.6;
}

/* =========================================
   SEGMENTED FILTER TABS
========================================= */

.activity-tabs {
  display: grid;

  grid-template-columns: repeat(3, minmax(0, 1fr));

  align-items: center;

  gap: 4px;

  width: 100%;

  margin: 0 0 20px;
  padding: 4px;

  background: #e8eeea;

  border-radius: 999px;
}

.activity-tab {
  display: flex !important;

  align-items: center;
  justify-content: center;

  width: 100%;
  min-width: 0;
  min-height: 42px;

  margin: 0 !important;
  padding: 10px 8px !important;

  background: transparent !important;

  color: var(--activity-text) !important;

  border: none !important;
  border-radius: 999px !important;

  font-family: inherit;
  font-size: var(--secondary-size) !important;
  font-weight: 550 !important;

  line-height: 1.4;
  text-align: center;
  white-space: nowrap;

  box-shadow: none !important;

  cursor: pointer;

  transition:
    background 0.2s ease,
    color 0.2s ease,
    box-shadow 0.2s ease;
}

.activity-tab:hover:not(.is-active) {
  background: rgba(23, 97, 61, 0.06) !important;
}

.activity-tab.is-active {
  background: var(--activity-green) !important;

  color: #ffffff !important;

  font-weight: 650 !important;

  box-shadow:
    0 3px 8px rgba(23, 97, 61, 0.12) !important;
}

.activity-tab:focus-visible {
  outline: 2px solid var(--activity-green);
  outline-offset: 3px;
}

/* =========================================
   RIDE LIST
========================================= */

.activity-list {
  display: flex;
  flex-direction: column;

  gap: 12px;

  width: 100%;
  min-width: 0;

  margin: 0;
  padding: 0;
}

/* =========================================
   RIDE CARDS
========================================= */

.ride-card {
  display: flex !important;

  align-items: center;
  justify-content: space-between;

  gap: 16px;

  width: 100%;
  min-width: 0;

  margin: 0 !important;
  padding: 20px 22px !important;

  background: #ffffff !important;

  color: var(--activity-text) !important;

  border: 1px solid var(--activity-border);
  border-radius: 16px;

  text-decoration: none !important;

  box-shadow:
    0 3px 12px rgba(25, 60, 40, 0.045);

  cursor: pointer;

  transition:
    background 0.2s ease,
    border-color 0.2s ease,
    box-shadow 0.2s ease;
}

.ride-card:hover {
  background: #fcfefc !important;

  border-color: #c8dbce;

  box-shadow:
    0 5px 16px rgba(25, 60, 40, 0.08);
}

.ride-card:focus-visible {
  outline: 2px solid var(--activity-green);
  outline-offset: 3px;
}

/* =========================================
   RIDE INFORMATION
========================================= */

.ride-content {
  display: flex;
  flex-direction: column;

  align-items: flex-start;

  flex: 1;

  gap: 5px;

  min-width: 0;
}

.ride-route {
  margin: 0 !important;

  color: var(--activity-text) !important;

  font-size: var(--card-title-size) !important;
  font-weight: 700;

  line-height: 1.4;
  letter-spacing: normal;

  overflow-wrap: anywhere;
}

.route-arrow {
  display: inline;

  color: inherit;

  font-weight: 600;
}

.ride-date {
  margin: 0 !important;

  color: var(--activity-muted);

  font-size: var(--secondary-size);
  font-weight: 400;

  line-height: 1.5;
}

/* =========================================
   STATUS BADGES
========================================= */

.ride-status {
  display: inline-flex;

  align-items: center;
  justify-content: center;

  align-self: flex-start;

  min-height: 25px;

  margin-top: 3px;
  padding: 4px 12px;

  border-radius: 8px;

  font-size: var(--caption-size);
  font-weight: 650;

  line-height: 1.4;
  white-space: nowrap;
}

/* PENDING — YELLOW */

.status-pending {
  background: #fff0c4;
  color: #926000;
}

/* ACCEPTED — BLUE */

.status-accepted {
  background: #dcecfb;
  color: #205b91;
}

/* COMPLETED — GREEN */

.status-completed {
  background: #d9f1e2;
  color: #17613d;
}

/* CANCELLED — RED */

.status-cancelled {
  background: #fbe0df;
  color: #a51d1d;
}

/* DECLINED — RED */

.status-declined {
  background: #fbe0df;
  color: #a51d1d;
}

/* DEFAULT — GRAY */

.status-default {
  background: #edf0ed;
  color: #68736d;
}

/* =========================================
   RIGHT CHEVRON
========================================= */

.ride-chevron {
  display: block;

  width: 21px;
  height: 21px;

  min-width: 21px;

  color: var(--activity-text);

  flex-shrink: 0;

  transition: transform 0.2s ease;
}

.ride-card:hover .ride-chevron {
  transform: translateX(2px);
}

/* =========================================
   LOADING AND EMPTY STATES
========================================= */

.activity-message {
  display: flex;
  flex-direction: column;

  align-items: center;
  justify-content: center;

  gap: 10px;

  min-height: 180px;

  padding: 30px 20px;

  background: #ffffff;

  border: 1px solid var(--activity-border);
  border-radius: 16px;

  text-align: center;
}

.activity-message h2 {
  margin: 0 !important;

  color: var(--activity-text);

  font-size: var(--card-title-size) !important;
  font-weight: 650;
}

.activity-message p {
  margin: 0 !important;

  color: var(--activity-muted);

  font-size: var(--secondary-size);

  line-height: 1.6;
}

.empty-icon {
  display: flex;

  align-items: center;
  justify-content: center;

  width: 54px;
  height: 54px;

  margin-bottom: 4px;

  background: #e5f1e8;

  color: var(--activity-green);

  border-radius: 50%;
}

.empty-icon svg {
  width: 26px;
  height: 26px;
}

/* =========================================
   LOADING SPINNER
========================================= */

.loading-spinner {
  display: block;

  width: 28px;
  height: 28px;

  border: 3px solid #dce9df;
  border-top-color: var(--activity-green);
  border-radius: 50%;

  animation: activity-spin 0.8s linear infinite;
}

@keyframes activity-spin {
  to {
    transform: rotate(360deg);
  }
}

/* =========================================
   ERROR STATE
========================================= */

.activity-error {
  padding: 14px 16px;

  background: #fbeaea;

  color: #9b1c1c;

  border: 1px solid #f4d4d4;
  border-radius: 12px;

  font-size: var(--secondary-size);

  line-height: 1.5;
}

/* =========================================
   DESKTOP AND TABLET
========================================= */

@media (min-width: 768px) {

  .activity-page {
    padding-top: 24px !important;
  }

  .activity-heading {
    margin-bottom: 28px;
  }

  .activity-tabs {
    margin-bottom: 24px;
  }

  .activity-tab {
    min-height: 44px;
  }

  .activity-list {
    gap: 14px;
  }

  .ride-card {
    padding: 22px 24px !important;
  }

  .ride-content {
    gap: 6px;
  }
}

/* =========================================
   MOBILE
========================================= */

@media (width < 768px) {

  .activity-page {
    --title-size: 28px;
    --card-title-size: 16px;
    --body-size: 15px;
    --secondary-size: 14px;
    --caption-size: 12px;

    max-width: none !important;

    padding: 20px 16px 24px !important;
  }

  /* PAGE HEADING */

  .activity-heading {
    margin-bottom: 22px;
  }

  .activity-eyebrow {
    margin-bottom: 5px !important;
  }

  .activity-heading h1 {
    margin-bottom: 8px !important;
  }

  .activity-description {
    font-size: 15px;
  }

  /* FILTER TABS */

  .activity-tabs {
    gap: 3px;

    margin-bottom: 18px;
    padding: 4px;
  }

  .activity-tab {
    min-height: 40px;

    padding: 9px 5px !important;

    font-size: 13px !important;
  }

  /* RIDE CARDS */

  .activity-list {
    gap: 10px;
  }

  .ride-card {
    gap: 12px;

    padding: 17px 16px !important;

    border-radius: 16px;
  }

  .ride-content {
    gap: 4px;
  }

  .ride-route {
    font-size: 16px !important;
    font-weight: 700;
  }

  .ride-date {
    font-size: 14px;
  }

  .ride-status {
    min-height: 24px;

    margin-top: 4px;
    padding: 4px 10px;

    font-size: 12px;
  }

  .ride-chevron {
    width: 19px;
    height: 19px;
    min-width: 19px;
  }
}

/* =========================================
   SMALL MOBILE DEVICES
========================================= */

@media (max-width: 360px) {

  .activity-page {
    padding-left: 12px !important;
    padding-right: 12px !important;
  }

  .activity-heading h1 {
    font-size: 26px !important;
  }

  .activity-tab {
    font-size: 12px !important;
  }

  .ride-card {
    padding: 15px 14px !important;
  }

  .ride-route {
    font-size: 15px !important;
  }

  .ride-date {
    font-size: 13px;
  }
}

/* =========================================
   REDUCED MOTION
========================================= */

@media (prefers-reduced-motion: reduce) {

  .activity-tab,
  .ride-card,
  .ride-chevron {
    transition: none;
  }

  .loading-spinner {
    animation: none;
  }
}
</style>