
<script setup lang="ts">
import type { AdminReport } from '~/types/api'
import { useAdminService } from '~/services/admin'

definePageMeta({ middleware: ['auth', 'role'], role: 'admin' })

const service = useAdminService()

const allReports = ref<AdminReport[]>([])
const loading = ref(true)
const loadError = ref('')
const banner = ref('')
const status = ref('Open')

// Load all reports so summary counts remain accurate.
async function load() {
  loading.value = true
  loadError.value = ''

  try {
    allReports.value = await service.reports({})
  } catch (e) {
    loadError.value = toApiError(e).message
  } finally {
    loading.value = false
  }
}

onMounted(load)

// Filter reports locally.
const reports = computed(() => {
  if (!status.value) return allReports.value

  return allReports.value.filter(
    r => r.status.toLowerCase() === status.value.toLowerCase()
  )
})

// Summary statistics.
const summary = computed(() => [
  {
    label: 'Open reports',
    value: allReports.value.filter(r => r.status === 'Open').length,
    color: 'open'
  },
  {
    label: 'Under review',
    value: allReports.value.filter(r => r.status === 'Under review').length,
    color: 'review'
  },
  {
    label: 'Resolved reports',
    value: allReports.value.filter(r => r.status === 'Resolved').length,
    color: 'resolved'
  },
  {
    label: 'Dismissed reports',
    value: allReports.value.filter(r => r.status === 'Dismissed').length,
    color: 'dismissed'
  }
])

// Dialog
const dialog = ref<any>(null)
const target = ref<AdminReport | null>(null)
const mode = ref<'Resolved' | 'Dismissed'>('Resolved')
const dialogError = ref('')
const dialogBusy = ref(false)

const reasons = computed(() =>
  mode.value === 'Resolved' ? resolveReasons : dismissReasons
)

function openDialog(r: AdminReport, m: 'Resolved' | 'Dismissed') {
  target.value = r
  mode.value = m
  dialogError.value = ''
  dialog.value?.open()
}

async function confirm(p: { reasonCode: string; note: string }) {
  if (!target.value) return

  dialogBusy.value = true
  dialogError.value = ''

  try {
    await service.updateReport(target.value.id, {
      status: mode.value,
      reasonCode: p.reasonCode,
      note: p.note
    })

    dialog.value?.close()
    banner.value = `Report marked as ${mode.value.toLowerCase()}.`

    await load()
  } catch (e) {
    dialogError.value = toApiError(e).message
  } finally {
    dialogBusy.value = false
  }
}

// Mark under review.
async function underReview(r: AdminReport) {
  banner.value = ''

  try {
    await service.updateReport(r.id, {
      status: 'Under review'
    })

    banner.value = 'Report marked as under review.'
    await load()
  } catch (e) {
    banner.value = toApiError(e).message
  }
}

// Hide or show review.
async function toggleHidden(r: AdminReport) {
  if (!r.reviewId) return

  banner.value = ''

  try {
    await service.hideReview(r.reviewId, !r.reviewHidden)

    banner.value = r.reviewHidden
      ? 'Review is visible again.'
      : 'Review hidden from passengers.'

    await load()
  } catch (e) {
    banner.value = toApiError(e).message
  }
}

// Date formatting.
const when = (iso: string) =>
  new Date(iso).toLocaleString('en-PH', {
    dateStyle: 'medium',
    timeStyle: 'short'
  })

function statusClass(value: string) {
  return value.toLowerCase().replace(/\s+/g, '-')
}
</script>

<template>
  <main class="reports-page">

    <!-- MAIN REPORTS OVERVIEW CARD -->

    <section class="overview-card">

      <header class="page-header">
        <p class="eyebrow">SAFETY MANAGEMENT</p>

        <h1>Reports</h1>

        <p class="page-description">
          Review and manage safety reports submitted by passengers
          and drivers across the campus.
        </p>
      </header>

      <!-- SUMMARY CARDS -->

      <section class="summary-grid">

        <article
          v-for="stat in summary"
          :key="stat.label"
          class="summary-card"
          :class="stat.color"
        >
          <div class="summary-info">
            <strong>
              {{ loading ? '—' : stat.value }}
            </strong>

            <span>{{ stat.label }}</span>
          </div>
        </article>

      </section>

    </section>

    <!-- FIND REPORTS CARD -->

    <section class="filter-panel">

      <div class="filter-heading">
        <div>
          <h2>Find reports</h2>
          <p>Filter safety reports by their current status.</p>
        </div>
      </div>

      <div class="filter-grid">

        <div class="filter-field">
          <label for="r-status">Report status</label>

          <select
            id="r-status"
            v-model="status"
          >
            <option value="">All statuses</option>
            <option value="Open">Open</option>
            <option value="Under review">Under review</option>
            <option value="Resolved">Resolved</option>
            <option value="Dismissed">Dismissed</option>
          </select>
        </div>

      </div>

    </section>

    <!-- NOTIFICATIONS -->

    <div
      v-if="banner"
      class="success-banner"
      role="status"
    >
      {{ banner }}
    </div>

    <div
      v-if="loadError"
      class="error-banner"
      role="alert"
    >
      {{ loadError }}

      <button type="button" @click="load">
        Try again
      </button>
    </div>

    <!-- RESULTS HEADER -->

    <div class="results-header">
      <span>
        {{ loading ? 'Loading reports...' : `${reports.length} records` }}
      </span>

      <span class="results-caption">
        Safety reports
      </span>
    </div>

    <!-- LOADING -->

    <div v-if="loading" class="empty-state">
      <p>Loading reports...</p>
    </div>

    <!-- EMPTY STATE -->

    <div
      v-else-if="!loadError && !reports.length"
      class="empty-state"
    >
      <div class="empty-content">
        <h3>No reports found</h3>

        <p>
          There are currently no reports with this status.
          New safety reports will appear here when submitted.
        </p>
      </div>
    </div>

    <!-- REPORT CARDS -->

    <section
      v-else-if="!loadError"
      class="reports-grid"
    >

      <article
        v-for="r in reports"
        :key="r.id"
        class="report-card"
        :class="`report-${statusClass(r.status)}`"
      >

        <!-- REPORT HEADER -->

        <div class="report-header">

          <span
            class="status-badge"
            :class="`badge-${statusClass(r.status)}`"
          >
            {{ r.status }}
          </span>

          <span class="report-date">
            {{ when(r.createdAt) }}
          </span>

        </div>

        <!-- CATEGORY -->

        <div class="report-title">
          <h3>{{ r.categoryLabel }}</h3>
        </div>

        <!-- REPORTER -->

        <div class="reporter-info">
          <span class="detail-label">REPORTED BY</span>

          <strong>{{ r.reporterName }}</strong>

          <span class="reporter-role">
            {{ r.reporterRole }}
          </span>
        </div>

        <!-- REPORTED TARGET -->

        <div class="target-info">
          <span class="detail-label">REPORTED SUBJECT</span>

          <strong>
            {{ r.targetType === 'review'
              ? `Review of ${r.targetName}`
              : `${r.targetName} (${r.targetType})`
            }}
          </strong>
        </div>

        <!-- DESCRIPTION -->

        <div class="description-box">
          <span class="detail-label">REPORT DESCRIPTION</span>

          <p>{{ r.description }}</p>
        </div>

        <!-- ADMIN NOTE -->

        <div
          v-if="r.adminNote"
          class="admin-note"
        >
          <span class="detail-label">ADMIN NOTE</span>
          <p>{{ r.adminNote }}</p>
        </div>

        <!-- ACTIONS -->

        <div class="card-actions">

          <button
            v-if="r.status === 'Open'"
            type="button"
            class="btn-outline"
            @click="underReview(r)"
          >
            Mark under review
          </button>

          <template
            v-if="r.status === 'Open' || r.status === 'Under review'"
          >
            <button
              type="button"
              class="btn-primary"
              @click="openDialog(r, 'Resolved')"
            >
              Resolve
            </button>

            <button
              type="button"
              class="btn-danger"
              @click="openDialog(r, 'Dismissed')"
            >
              Dismiss
            </button>
          </template>

          <button
            v-if="r.reviewId"
            type="button"
            class="btn-outline"
            @click="toggleHidden(r)"
          >
            {{ r.reviewHidden
              ? 'Show review again'
              : 'Hide review'
            }}
          </button>

        </div>

      </article>

    </section>

    <!-- CONFIRMATION DIALOG -->

    <ReasonDialog
      ref="dialog"
      :title="mode === 'Resolved'
        ? 'Resolve this report'
        : 'Dismiss this report'"
      intro="Your reason is saved with the report."
      :reasons="reasons"
      :confirm-label="mode === 'Resolved'
        ? 'Resolve report'
        : 'Dismiss report'"
      :tone="mode === 'Resolved' ? 'primary' : 'danger'"
      :busy="dialogBusy"
      :error="dialogError"
      @confirm="confirm"
    />

  </main>
</template>

<style scoped>

/* =================================
   MAIN PAGE
================================= */

.reports-page {
  width: 100%;
  max-width: 1500px;
  margin: 0 auto;
  padding: 30px 35px 55px;
  box-sizing: border-box;
  color: #25392d;
}

/* =================================
   MAIN OVERVIEW CARD
================================= */

.overview-card {
  width: 100%;
  padding: 34px;
  margin-bottom: 30px;
  box-sizing: border-box;

  background: #fff;
  border: 1px solid #e9eee9;
  border-radius: 21px;

  box-shadow: 0 8px 28px rgba(30, 60, 40, .045);

  transition: box-shadow .25s ease;
}

.overview-card:hover {
  box-shadow: 0 12px 32px rgba(30, 60, 40, .075);
}

/* =================================
   PAGE HEADER
================================= */

.page-header {
  margin-bottom: 30px;
}

.eyebrow {
  margin: 0 0 9px;
  color: #39815a;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 1.5px;
}

.page-header h1 {
  margin: 0;
  color: #20352a;
  font-size: clamp(27px, 2.5vw, 35px);
  font-weight: 800;
}

.page-description {
  max-width: 750px;
  margin: 11px 0 0;
  color: #77847b;
  font-size: 14px;
  line-height: 1.7;
}

/* =================================
   SUMMARY CARDS
================================= */

.summary-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 20px;
}

.summary-card {
  min-height: 115px;
  display: flex;
  align-items: center;
  padding: 24px 26px;
  box-sizing: border-box;

  border: 1px solid transparent;
  border-radius: 16px;

  transition:
    transform .25s ease,
    box-shadow .25s ease;
}

.summary-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 12px 25px rgba(30, 60, 40, .09);
}

.summary-card.open {
  background: #fff2d4;
  color: #946b16;
}

.summary-card.review {
  background: #e9effc;
  color: #49669b;
}

.summary-card.resolved {
  background: #e3f3e8;
  color: #17613d;
}

.summary-card.dismissed {
  background: #fbe7e5;
  color: #a44941;
}

.summary-info {
  display: grid;
  gap: 8px;
}

.summary-info strong {
  font-size: 32px;
  line-height: 1;
  font-weight: 800;
}

.summary-info span {
  font-size: 13px;
  font-weight: 700;
}

/* =================================
   FILTER PANEL
================================= */

.filter-panel {
  padding: 29px 30px;
  margin-bottom: 29px;

  background: #fff;
  border: 1px solid #e9eee9;
  border-radius: 19px;

  box-shadow: 0 6px 24px rgba(30, 60, 40, .045);

  transition: box-shadow .25s ease;
}

.filter-panel:hover {
  box-shadow: 0 10px 27px rgba(30, 60, 40, .07);
}

.filter-heading {
  margin-bottom: 22px;
}

.filter-heading h2 {
  margin: 0;
  color: #25392d;
  font-size: 19px;
  font-weight: 800;
}

.filter-heading p {
  margin: 7px 0 0;
  color: #849087;
  font-size: 13px;
}

.filter-grid {
  display: grid;
  grid-template-columns: minmax(220px, 1fr);
  gap: 16px;
}

.filter-field {
  max-width: 100%;
}

.filter-field label {
  display: block;
  margin-bottom: 10px;
  color: #35443a;
  font-size: 13px;
  font-weight: 700;
}

.filter-field select {
  width: 100%;
  height: 51px;
  padding: 0 15px;

  border: 1px solid #dce4dc;
  border-radius: 11px;

  background: #fff;
  color: #25392d;

  font-family: inherit;
  font-size: 14px;
  outline: none;

  transition: border-color .2s, box-shadow .2s;
}

.filter-field select:focus {
  border-color: #17613d;
  box-shadow: 0 0 0 3px rgba(23, 97, 61, .09);
}

/* =================================
   RESULTS HEADER
================================= */

.results-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: 27px 0 17px;

  color: #65766a;
  font-size: 14px;
  font-weight: 700;
}

.results-caption {
  color: #879389;
  font-size: 12px;
  font-weight: 500;
}

/* =================================
   REPORT GRID
================================= */

.reports-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: stretch;
  gap: 23px;
}

/* =================================
   REPORT CARD
================================= */

.report-card {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 25px 25px 24px;
  box-sizing: border-box;

  background: #fff;

  border: 1px solid #edf0ec;
  border-radius: 18px;

  box-shadow: 0 7px 22px rgba(30, 60, 40, .05);

  transition:
    transform .25s ease,
    box-shadow .25s ease,
    border-color .25s ease;
}

/* CURVED BOTTOM ACCENT */

.report-card::after {
  content: "";
  position: absolute;
  left: 13px;
  right: 13px;
  bottom: 0;

  height: 3px;

  border-radius: 0 0 18px 18px;
  background: #17613d;

  transition: left .25s ease, right .25s ease;
}

.report-open::after {
  background: #e5ad28;
}

.report-under-review::after {
  background: #6482bb;
}

.report-resolved::after {
  background: #17613d;
}

.report-dismissed::after {
  background: #bd423b;
}

.report-card:hover {
  transform: translateY(-4px);
  border-color: #d2e3d6;
  box-shadow: 0 14px 30px rgba(30, 60, 40, .10);
}

.report-card:hover::after {
  left: 20px;
  right: 20px;
}

/* =================================
   REPORT HEADER
================================= */

.report-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 21px;
}

.status-badge {
  display: inline-flex;
  align-items: center;
  padding: 7px 13px;
  border-radius: 30px;

  font-size: 11px;
  font-weight: 800;
}

.badge-open {
  background: #fff0c9;
  color: #946b16;
}

.badge-under-review {
  background: #e8edfb;
  color: #49669b;
}

.badge-resolved {
  background: #dff0e5;
  color: #17613d;
}

.badge-dismissed {
  background: #fbe4e2;
  color: #a44941;
}

.report-date {
  color: #879389;
  font-size: 12px;
}

/* =================================
   REPORT TITLE
================================= */

.report-title {
  margin-bottom: 20px;
}

.report-title h3 {
  margin: 0;
  color: #25392d;
  font-size: 18px;
  font-weight: 800;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

/* =================================
   REPORTER INFORMATION
================================= */

.reporter-info,
.target-info {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
  margin-bottom: 17px;
}

.detail-label {
  display: block;
  width: 100%;
  margin-bottom: 2px;

  color: #879389;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: .8px;
}

.reporter-info strong,
.target-info strong {
  color: #304238;
  font-size: 13px;
  overflow-wrap: anywhere;
}

.reporter-role {
  color: #849087;
  font-size: 12px;
}

/* =================================
   DESCRIPTION
================================= */

.description-box {
  padding: 17px 18px;
  margin: 4px 0 15px;

  background: #f3f6f3;
  border-radius: 13px;
}

.description-box p,
.admin-note p {
  margin: 8px 0 0;
  color: #536259;
  font-size: 13px;
  line-height: 1.7;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

/* =================================
   ADMIN NOTE
================================= */

.admin-note {
  padding: 14px 16px;
  margin-bottom: 15px;

  border-left: 3px solid #17613d;
  border-radius: 7px;

  background: #f0f6f1;
}

/* =================================
   ACTION BUTTONS
================================= */

.card-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: auto;
  padding-top: 13px;
}

.card-actions button {
  min-height: 40px;
  padding: 0 17px;

  border: 1px solid #dce4dc;
  border-radius: 30px;

  background: #fff;

  color: #43564a;
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;

  cursor: pointer;

  transition:
    background .2s ease,
    border-color .2s ease,
    transform .2s ease;
}

.card-actions button:hover {
  transform: translateY(-2px);
}

.btn-outline:hover {
  background: #edf6ef;
  border-color: #a8c9b4;
  color: #17613d;
}

.card-actions .btn-primary {
  border-color: #17613d;
  background: #17613d;
  color: #fff;
}

.card-actions .btn-primary:hover {
  background: #124c30;
}

.card-actions .btn-danger {
  border-color: #e6c2bf;
  color: #b52f2a;
}

.card-actions .btn-danger:hover {
  background: #fff0ef;
  border-color: #dba5a1;
}

/* =================================
   NOTIFICATIONS
================================= */

.success-banner,
.error-banner {
  padding: 15px 18px;
  margin: 17px 0;
  border-radius: 12px;
  font-size: 13px;
  line-height: 1.6;
}

.success-banner {
  background: #e5f3e9;
  color: #17613d;
}

.error-banner {
  background: #fbe9e7;
  color: #a44941;
}

.error-banner button {
  margin-left: 10px;
  border: none;
  background: transparent;
  color: inherit;
  font-weight: 800;
  cursor: pointer;
}

/* =================================
   EMPTY STATE
================================= */

.empty-state {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 150px;
  padding: 35px 25px;
  box-sizing: border-box;

  border: 1px solid #edf0ec;
  border-radius: 18px;

  background: #fff;
  box-shadow: 0 6px 22px rgba(30, 60, 40, .04);

  text-align: center;
}

.empty-content h3 {
  margin: 0 0 9px;
  color: #25392d;
  font-size: 17px;
}

.empty-content p {
  max-width: 460px;
  margin: 0;
  color: #849087;
  font-size: 13px;
  line-height: 1.7;
}

/* =================================
   TABLET
================================= */

@media (max-width: 1050px) {
  .summary-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .reports-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

/* =================================
   MOBILE - HORIZONTAL SUMMARY SCROLL
================================= */

@media (max-width: 650px) {

  .reports-page {
    padding: 16px 12px 35px;
    overflow-x: hidden;
  }

  /* OVERVIEW CARD */

  .overview-card {
    padding: 22px 17px;
    margin-bottom: 22px;
    border-radius: 17px;
    overflow: hidden;
  }

  .page-header {
    margin-bottom: 22px;
  }

  .page-header h1 {
    font-size: 25px;
  }

  .page-description {
    font-size: 13px;
    line-height: 1.6;
  }

  /* HORIZONTAL SUMMARY SCROLL */

  .summary-grid {
    display: grid;

    grid-template-columns: unset;
    grid-auto-flow: column;
    grid-auto-columns: 82%;

    gap: 13px;

    overflow-x: auto;
    overflow-y: hidden;

    padding: 3px 2px 14px;

    scroll-snap-type: x mandatory;
    scroll-behavior: smooth;
    -webkit-overflow-scrolling: touch;

    scrollbar-width: thin;
    scrollbar-color: #b6cfc0 transparent;
  }

  .summary-grid::-webkit-scrollbar {
    height: 4px;
  }

  .summary-grid::-webkit-scrollbar-track {
    background: transparent;
  }

  .summary-grid::-webkit-scrollbar-thumb {
    background: #b6cfc0;
    border-radius: 20px;
  }

  .summary-card {
    min-width: 0;
    min-height: 105px;
    padding: 20px;
    border-radius: 15px;

    scroll-snap-align: start;
  }

  .summary-info strong {
    font-size: 29px;
  }

  .summary-info span {
    font-size: 13px;
  }

  /* FILTER PANEL */

  .filter-panel {
    padding: 21px 17px;
    margin-bottom: 22px;
  }

  .filter-grid {
    grid-template-columns: 1fr;
    gap: 15px;
  }

  /* REPORT CARDS */

  .reports-grid {
    grid-template-columns: 1fr;
    gap: 16px;
  }

  .report-card {
    padding: 21px 18px;
  }

  .report-title h3 {
    font-size: 17px;
  }

  .card-actions button {
    flex: 1 1 auto;
  }

  .results-caption {
    display: none;
  }

  .report-card:hover,
  .summary-card:hover {
    transform: none;
  }
}

/* =================================
   SMALL MOBILE SCREENS
================================= */

@media (max-width: 380px) {

  .summary-grid {
    grid-auto-columns: 90%;
  }

  .overview-card {
    padding: 19px 13px;
  }

}

/* =================================
   REDUCED MOTION
================================= */

@media (prefers-reduced-motion: reduce) {

  .overview-card,
  .summary-card,
  .filter-panel,
  .report-card,
  .card-actions button {
    transition: none;
  }

  .report-card:hover,
  .summary-card:hover,
  .card-actions button:hover {
    transform: none;
  }
}

</style>
