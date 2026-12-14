<script setup lang="ts">
import { useReportService } from '~/services/reports'

definePageMeta({ middleware: ['auth'] })

const auth = useAuthStore()
const service = useReportService()

const { data, pending, error } = await useAsyncData(
  'my-reports',
  () => service.mine(),
  { server: false }
)

const back = computed(() =>
  auth.role === 'driver'
    ? '/driver/requests'
    : '/user/bookings'
)

const what: Record<string, string> = {
  driver: 'a driver',
  passenger: 'a passenger',
  review: 'a review'
}

const when = (iso: string) =>
  new Date(iso).toLocaleDateString('en-PH', {
    dateStyle: 'medium'
  })

/* =========================================
   REPORT FILTERS
========================================= */

type ReportTab = 'all' | 'open' | 'resolved'

const tab = ref<ReportTab>('all')

const tabs: {
  key: ReportTab
  label: string
}[] = [
  { key: 'all', label: 'All' },
  { key: 'open', label: 'Open' },
  { key: 'resolved', label: 'Resolved' }
]

const shown = computed(() => {
  const reports = [...(data.value ?? [])].sort(
    (a, b) =>
      new Date(b.createdAt).getTime() -
      new Date(a.createdAt).getTime()
  )

  if (tab.value === 'all') {
    return reports
  }

  return reports.filter(
    r => r.status.toLowerCase() === tab.value
  )
})

/* =========================================
   REPORT STATUS
========================================= */

function statusClass(status: string) {
  switch (status.toLowerCase()) {
    case 'open':
      return 'status-open'

    case 'resolved':
      return 'status-resolved'

    default:
      return 'status-default'
  }
}

/* =========================================
   EMPTY STATE
========================================= */

const emptyMessage = computed(() => {
  if (tab.value === 'open') {
    return 'You have no open reports.'
  }

  if (tab.value === 'resolved') {
    return 'You have no resolved reports yet.'
  }

  return 'You have not sent any reports.'
})
</script>

<template>
  <main class="reports-page">

    <!-- BACK LINK -->

    <NuxtLink :to="back" class="reports-back">
      <svg
        class="back-arrow"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M19 12H5" />
        <path d="m12 19-7-7 7-7" />
      </svg>

      <span>Back</span>
    </NuxtLink>

    <!-- PAGE HEADING -->

    <header class="reports-heading">
      <p class="reports-eyebrow">
        Reports
      </p>

      <h1>My reports</h1>

      <p class="reports-description">
        An administrator reviews every report.
        The status shows where yours stands.
      </p>
    </header>

    <!-- FILTER TABS -->

    <div
      class="reports-tabs"
      role="group"
      aria-label="Filter reports"
    >
      <button
        v-for="item in tabs"
        :key="item.key"
        type="button"
        class="reports-tab"
        :class="{ 'is-active': tab === item.key }"
        :aria-pressed="tab === item.key"
        @click="tab = item.key"
      >
        {{ item.label }}
      </button>
    </div>

    <!-- LOADING STATE -->

    <div
      v-if="pending"
      class="reports-message"
      role="status"
    >
      <span class="loading-spinner"></span>

      <p>Loading your reports...</p>
    </div>

    <!-- ERROR STATE -->

    <div
      v-else-if="error"
      class="reports-error"
      role="alert"
    >
      {{ toApiError(error).message }}
    </div>

    <!-- EMPTY STATE -->

    <div
      v-else-if="!shown.length"
      class="reports-message"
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
          <path
            d="M14 2H6a2 2 0 0 0-2 2v16
               a2 2 0 0 0 2 2h12
               a2 2 0 0 0 2-2V8Z"
          />

          <path d="M14 2v6h6" />
          <path d="M8 13h8M8 17h6" />
        </svg>
      </div>

      <h2>No reports to show</h2>

      <p>{{ emptyMessage }}</p>
    </div>

    <!-- REPORT CARDS -->

    <ul v-else class="reports-list">
      <li
        v-for="r in shown"
        :key="r.id"
        class="report-card"
      >
        <div class="report-content">

          <!-- STATUS BADGE -->

          <span
            class="report-status"
            :class="statusClass(r.status)"
          >
            {{ r.status }}
          </span>

          <!-- REPORT TITLE -->

          <h2 class="report-title">
            About {{ what[r.targetType] ?? r.targetType }}:
            {{ r.categoryLabel }}
          </h2>

          <!-- DATE -->

          <p class="report-date">
            Sent {{ when(r.createdAt) }}
          </p>

        </div>
      </li>
    </ul>

  </main>
</template>

<style scoped>

/* =========================================
   DESIGN TOKENS
========================================= */

.reports-page {
  --reports-green: #17613d;
  --reports-green-dark: #10482e;
  --reports-text: #17251d;
  --reports-muted: #68736d;
  --reports-border: #e8ede8;

  --title-size: 32px;
  --section-size: 22px;
  --card-title-size: 18px;
  --body-size: 16px;
  --secondary-size: 14px;
  --caption-size: 12px;

  width: 100%;
  max-width: 840px;

  margin: 0 auto;
  padding: 24px 24px 40px;

  color: var(--reports-text);

  font-family: inherit;
  font-size: var(--body-size);
  line-height: 1.5;

  box-sizing: border-box;
}

.reports-page *,
.reports-page *::before,
.reports-page *::after {
  box-sizing: border-box;
}

/* =========================================
   BACK LINK
========================================= */

.reports-back {
  display: inline-flex;

  align-items: center;

  gap: 8px;

  margin: 0 0 20px;

  color: var(--reports-green) !important;

  font-size: 14px;
  font-weight: 600;

  line-height: 1.5;

  text-decoration: none !important;

  transition: color 0.2s ease;
}

.reports-back:hover {
  color: var(--reports-green-dark) !important;

  text-decoration: none !important;
}

.reports-back span {
  text-decoration: none !important;
}

.back-arrow {
  display: block;

  width: 20px;
  height: 20px;

  color: var(--reports-green);

  flex-shrink: 0;
}

/* =========================================
   PAGE HEADING
========================================= */

.reports-heading {
  margin: 0 0 24px;
}

.reports-eyebrow {
  margin: 0 0 6px !important;

  color: var(--reports-green);

  font-size: var(--caption-size);
  font-weight: 750;

  line-height: 1.5;
  letter-spacing: 1px;

  text-transform: uppercase;
}

.reports-heading h1 {
  margin: 0 0 8px !important;

  color: var(--reports-text);

  font-size: var(--title-size) !important;
  font-weight: 750;

  line-height: 1.25;
  letter-spacing: normal;
}

.reports-description {
  margin: 0 !important;

  color: var(--reports-muted);

  font-size: var(--body-size);
  font-weight: 400;

  line-height: 1.6;
}

/* =========================================
   FILTER TABS
========================================= */

.reports-tabs {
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

.reports-tab {
  display: flex !important;

  align-items: center;
  justify-content: center;

  width: 100%;
  min-width: 0;
  min-height: 42px;

  margin: 0 !important;
  padding: 10px 8px !important;

  background: transparent !important;

  color: var(--reports-text) !important;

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

.reports-tab:hover:not(.is-active) {
  background: rgba(23, 97, 61, 0.06) !important;
}

.reports-tab.is-active {
  background: var(--reports-green) !important;

  color: #ffffff !important;

  font-weight: 650 !important;

  box-shadow:
    0 3px 8px rgba(23, 97, 61, 0.12) !important;
}

/* =========================================
   REPORT LIST
========================================= */

.reports-list {
  display: flex;
  flex-direction: column;

  gap: 12px;

  width: 100%;
  min-width: 0;

  margin: 0 !important;
  padding: 0 !important;

  list-style: none;
}

/* =========================================
   REPORT CARDS
========================================= */

.report-card {
  display: flex;

  align-items: center;
  justify-content: space-between;

  gap: 16px;

  width: 100%;
  min-width: 0;

  margin: 0 !important;
  padding: 20px 22px;

  background: #ffffff;

  border: 1px solid var(--reports-border);
  border-radius: 16px;

  box-shadow:
    0 3px 12px rgba(25, 60, 40, 0.045);
}

.report-content {
  display: flex;
  flex-direction: column;

  align-items: flex-start;

  flex: 1;

  gap: 7px;

  min-width: 0;
}

/* =========================================
   REPORT STATUS BADGES
========================================= */

.report-status {
  display: inline-flex;

  align-items: center;
  justify-content: center;

  align-self: flex-start;

  min-height: 25px;

  padding: 4px 12px;

  border-radius: 999px;

  font-size: var(--caption-size);
  font-weight: 650;

  line-height: 1.4;

  white-space: nowrap;
}

/* OPEN — YELLOW */

.status-open {
  background: #fff0c4;
  color: #926000;
}

/* RESOLVED — GREEN */

.status-resolved {
  background: #d9f1e2;
  color: #17613d;
}

/* DEFAULT — GRAY */

.status-default {
  background: #edf0ed;
  color: #68736d;
}

/* =========================================
   REPORT TITLE
========================================= */

.report-title {
  margin: 0 !important;

  color: var(--reports-text);

  font-size: var(--card-title-size) !important;
  font-weight: 700;

  line-height: 1.4;
  letter-spacing: normal;

  overflow-wrap: anywhere;
}

/* =========================================
   REPORT DATE
========================================= */

.report-date {
  margin: 0 !important;

  color: var(--reports-muted);

  font-size: var(--secondary-size);
  font-weight: 400;

  line-height: 1.5;
}

/* =========================================
   LOADING AND EMPTY STATES
========================================= */

.reports-message {
  display: flex;
  flex-direction: column;

  align-items: center;
  justify-content: center;

  gap: 10px;

  min-height: 180px;

  padding: 30px 20px;

  background: #ffffff;

  border: 1px solid var(--reports-border);
  border-radius: 16px;

  text-align: center;
}

.reports-message h2 {
  margin: 0 !important;

  color: var(--reports-text);

  font-size: var(--card-title-size) !important;
  font-weight: 650;
}

.reports-message p {
  margin: 0 !important;

  color: var(--reports-muted);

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

  color: var(--reports-green);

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
  border-top-color: var(--reports-green);
  border-radius: 50%;

  animation: reports-spin 0.8s linear infinite;
}

@keyframes reports-spin {
  to {
    transform: rotate(360deg);
  }
}

/* =========================================
   ERROR STATE
========================================= */

.reports-error {
  padding: 14px 16px;

  background: #fbeaea;

  color: #9b1c1c;

  border: 1px solid #f4d4d4;
  border-radius: 12px;

  font-size: var(--secondary-size);

  line-height: 1.5;
}

/* =========================================
   ACCESSIBILITY
========================================= */

.reports-back:focus-visible,
.reports-tab:focus-visible {
  outline: 2px solid var(--reports-green);
  outline-offset: 3px;
}

/* =========================================
   DESKTOP AND TABLET
========================================= */

@media (min-width: 768px) {

  .reports-heading {
    margin-bottom: 28px;
  }

  .reports-tabs {
    margin-bottom: 24px;
  }

  .reports-tab {
    min-height: 44px;
  }

  .reports-list {
    gap: 14px;
  }

  .report-card {
    padding: 22px 24px;
  }

  .report-content {
    gap: 8px;
  }
}

/* =========================================
   MOBILE
========================================= */

@media (max-width: 767px) {

  .reports-page {
    --title-size: 28px;
    --card-title-size: 16px;
    --body-size: 15px;
    --secondary-size: 14px;
    --caption-size: 12px;

    max-width: none;

    padding: 20px 16px 110px;
  }

  .reports-back {
    gap: 8px;

    margin-bottom: 18px;

    font-size: 14px;
  }

  .back-arrow {
    width: 19px;
    height: 19px;
  }

  .reports-heading {
    margin-bottom: 22px;
  }

  .reports-eyebrow {
    margin-bottom: 5px !important;
  }

  .reports-heading h1 {
    margin-bottom: 8px !important;
  }

  .reports-description {
    font-size: 15px;
  }

  .reports-tabs {
    gap: 3px;

    margin-bottom: 18px;
    padding: 4px;
  }

  .reports-tab {
    min-height: 40px;

    padding: 9px 5px !important;

    font-size: 13px !important;
  }

  .reports-list {
    gap: 10px;
  }

  .report-card {
    gap: 12px;

    padding: 17px 16px;

    border-radius: 16px;
  }

  .report-content {
    gap: 6px;
  }

  .report-status {
    min-height: 24px;

    padding: 4px 10px;

    font-size: 12px;
  }

  .report-title {
    font-size: 16px !important;
    font-weight: 700;
  }

  .report-date {
    font-size: 14px;
  }
}

/* =========================================
   SMALL MOBILE SCREENS
========================================= */

@media (max-width: 360px) {

  .reports-page {
    padding-left: 12px;
    padding-right: 12px;
  }

  .reports-heading h1 {
    font-size: 26px !important;
  }

  .reports-tab {
    font-size: 12px !important;
  }

  .report-card {
    padding: 15px 14px;
  }

  .report-title {
    font-size: 15px !important;
  }

  .report-date {
    font-size: 13px;
  }
}

/* =========================================
   REDUCED MOTION
========================================= */

@media (prefers-reduced-motion: reduce) {

  .reports-back,
  .reports-tab {
    transition: none;
  }

  .loading-spinner {
    animation: none;
  }
}
</style>