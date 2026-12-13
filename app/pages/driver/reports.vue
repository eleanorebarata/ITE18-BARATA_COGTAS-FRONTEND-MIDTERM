
<script setup lang="ts">
import type { MyReport } from '~/types/api'
import { useReportService } from '~/services/reports'

definePageMeta({
  layout: 'driver',
  middleware: ['auth', 'role'],
  role: 'driver'
})

const service = useReportService()

const reports = ref<MyReport[]>([])
const loading = ref(true)
const loadError = ref('')
const filter = ref('All')

async function loadReports() {
  loading.value = true
  loadError.value = ''

  try {
    reports.value = await service.mine()
  } catch (e) {
    loadError.value = toApiError(e).message
  } finally {
    loading.value = false
  }
}

onMounted(loadReports)

const filteredReports = computed(() => {
  if (filter.value === 'All') return reports.value
  return reports.value.filter(r => r.status === filter.value)
})

const reportCounts = computed(() => ({
  total: reports.value.length,
  open: reports.value.filter(r => r.status === 'Open').length,
  reviewing: reports.value.filter(r => r.status === 'Under review').length,
  resolved: reports.value.filter(r => r.status === 'Resolved').length,
  dismissed: reports.value.filter(r => r.status === 'Dismissed').length
}))

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-PH', {
    dateStyle: 'medium',
    timeStyle: 'short'
  })

function statusClass(status: string) {
  return status.toLowerCase().replace(/\s+/g, '-')
}

function targetLabel(type: string) {
  if (type === 'passenger') return 'Passenger'
  if (type === 'driver') return 'Driver'
  return 'Review'
}
</script>

<template>
  <main class="reports-page">

    <!-- HEADER -->
    <header class="page-header">
      <NuxtLink to="/driver/account" class="back-link">
        ← Back to Account
      </NuxtLink>

      <span class="eyebrow">DRIVER PORTAL</span>
      <h1>My Reports</h1>
      <p>
        Track the reports you have submitted about passengers
        and check their current status.
      </p>
    </header>

    <!-- SUMMARY -->
    <section class="summary-card">
      <div class="summary-icon">📋</div>

      <div>
        <span>TOTAL REPORTS SUBMITTED</span>
        <h2>{{ reportCounts.total }}</h2>
        <p>Reports submitted through your driver account</p>
      </div>
    </section>

    <!-- REPORT STATISTICS -->
    <section class="stats-grid">
      <article class="stat-card">
        <span class="stat-dot open-dot"></span>
        <span>Open</span>
        <strong>{{ reportCounts.open }}</strong>
      </article>

      <article class="stat-card">
        <span class="stat-dot review-dot"></span>
        <span>Under review</span>
        <strong>{{ reportCounts.reviewing }}</strong>
      </article>

      <article class="stat-card">
        <span class="stat-dot resolved-dot"></span>
        <span>Resolved</span>
        <strong>{{ reportCounts.resolved }}</strong>
      </article>

      <article class="stat-card">
        <span class="stat-dot dismissed-dot"></span>
        <span>Dismissed</span>
        <strong>{{ reportCounts.dismissed }}</strong>
      </article>
    </section>

    <!-- REPORT LIST -->
    <section class="reports-section">

      <div class="section-heading">
        <div>
          <span class="eyebrow">REPORT HISTORY</span>
          <h2>Submitted reports</h2>
          <p>View the progress of your submitted reports.</p>
        </div>

        <button
          type="button"
          class="refresh-button"
          :disabled="loading"
          @click="loadReports"
        >
          ↻ Refresh
        </button>
      </div>

      <!-- FILTER -->
      <div class="filter-wrapper">
        <label for="report-filter">Filter by status</label>

        <select id="report-filter" v-model="filter">
          <option>All</option>
          <option>Open</option>
          <option>Under review</option>
          <option>Resolved</option>
          <option>Dismissed</option>
        </select>
      </div>

      <!-- LOADING -->
      <div v-if="loading" class="message-card" role="status">
        <span class="loading-icon">⏳</span>
        <strong>Loading your reports...</strong>
        <p>Please wait while we retrieve your report history.</p>
      </div>

      <!-- ERROR -->
      <div v-else-if="loadError" class="message-card error-card" role="alert">
        <span class="loading-icon">⚠️</span>
        <strong>Unable to load reports</strong>
        <p>{{ loadError }}</p>

        <button type="button" class="retry-button" @click="loadReports">
          Try again
        </button>
      </div>

      <!-- EMPTY -->
      <div v-else-if="!reports.length" class="message-card">
        <span class="loading-icon">📭</span>
        <strong>No reports submitted yet</strong>
        <p>
          Reports you submit about passengers will appear here.
        </p>
      </div>

      <div v-else-if="!filteredReports.length" class="message-card">
        <span class="loading-icon">🔎</span>
        <strong>No matching reports</strong>
        <p>There are no reports under this status.</p>
      </div>

      <!-- REPORT CARDS -->
      <div v-else class="report-list">

        <article
          v-for="report in filteredReports"
          :key="report.id"
          class="report-card"
        >
          <div class="report-top">
            <div class="report-type">
              <span class="report-icon">🚩</span>

              <div>
                <span class="report-label">REPORT CATEGORY</span>
                <h3>{{ report.categoryLabel }}</h3>
              </div>
            </div>

            <span
              class="status-badge"
              :class="statusClass(report.status)"
            >
              {{ report.status }}
            </span>
          </div>

          <div class="report-information">
            <div>
              <span class="info-label">REPORTED SUBJECT</span>
              <strong>{{ targetLabel(report.targetType) }}</strong>
            </div>

            <div>
              <span class="info-label">DATE SUBMITTED</span>
              <strong>{{ when(report.createdAt) }}</strong>
            </div>
          </div>

          <div class="report-footer">
            <span>Report ID</span>
            <code>{{ report.id }}</code>
          </div>
        </article>

      </div>
    </section>

    <!-- INFORMATION -->
    <section class="information-card">
      <span>ℹ️</span>

      <div>
        <strong>About your reports</strong>
        <p>
          All submitted reports are reviewed by the administrator.
          You can monitor their progress here. Only administrators
          can update the report status.
        </p>
      </div>
    </section>

    <footer class="page-footer">
      <strong>CSU MOBILITY</strong>
      <p>Driver Portal · My Reports</p>
    </footer>

  </main>
</template>

<style scoped>
.reports-page {
  width: 100%;
  max-width: 1050px;
  margin: 0 auto;
  padding: 28px 24px 45px;
  box-sizing: border-box;
  color: #26372d;
}

.reports-page * {
  box-sizing: border-box;
}

.page-header {
  margin-bottom: 25px;
}

.back-link {
  display: inline-block;
  margin-bottom: 22px;
  color: #1b6b3a;
  font-size: 14px;
  font-weight: 700;
  text-decoration: none;
}

.back-link:hover {
  text-decoration: underline;
}

.eyebrow {
  display: block;
  color: #1b6b3a;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 1.4px;
}

.page-header h1 {
  margin: 7px 0;
  font-size: 32px;
}

.page-header p {
  color: #758078;
  font-size: 14px;
  line-height: 1.6;
}

/* SUMMARY */

.summary-card {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 25px;
  border-radius: 16px;
  background: linear-gradient(120deg, #14532d, #25804b);
  color: white;
}

.summary-icon {
  display: grid;
  place-items: center;
  width: 60px;
  height: 60px;
  flex-shrink: 0;
  border-radius: 14px;
  background: #ffffff20;
  font-size: 29px;
}

.summary-card span {
  color: #d1e8d7;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 1px;
}

.summary-card h2 {
  margin: 5px 0;
  font-size: 34px;
  color: white;
}

.summary-card p {
  margin: 0;
  color: #e2eee5;
  font-size: 12px;
}

/* STATISTICS */

.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 13px;
  margin-top: 20px;
}

.stat-card {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  gap: 8px;
  padding: 17px;
  border: 1px solid #e4eae4;
  border-radius: 12px;
  background: white;
}

.stat-card > span:nth-child(2) {
  color: #647269;
  font-size: 12px;
}

.stat-card strong {
  grid-column: 1 / -1;
  color: #26372d;
  font-size: 25px;
}

.stat-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
}

.open-dot { background: #d99b32; }
.review-dot { background: #4385c5; }
.resolved-dot { background: #27834b; }
.dismissed-dot { background: #929a94; }

/* REPORT SECTION */

.reports-section {
  margin-top: 38px;
}

.section-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 20px;
}

.section-heading h2 {
  margin: 6px 0;
  font-size: 22px;
}

.section-heading p {
  margin: 0;
  color: #77847b;
  font-size: 13px;
}

.refresh-button,
.retry-button {
  min-height: 42px;
  padding: 9px 15px;
  border: 1px solid #1b6b3a;
  border-radius: 8px;
  background: white;
  color: #1b6b3a;
  font-weight: 700;
  cursor: pointer;
}

.refresh-button:disabled {
  opacity: .5;
  cursor: not-allowed;
}

.filter-wrapper {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 17px;
}

.filter-wrapper label {
  color: #536359;
  font-size: 12px;
  font-weight: 700;
}

.filter-wrapper select {
  width: 100%;
  max-width: 300px;
  min-height: 45px;
  padding: 0 12px;
  border: 1px solid #dce5dd;
  border-radius: 8px;
  background: white;
  font: inherit;
}

/* REPORT CARDS */

.report-list {
  display: grid;
  gap: 14px;
}

.report-card {
  padding: 20px;
  border: 1px solid #e3eae3;
  border-radius: 13px;
  background: white;
  box-shadow: 0 3px 12px #193d2708;
}

.report-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.report-type {
  display: flex;
  align-items: center;
  gap: 12px;
}

.report-icon {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 11px;
  background: #eaf4ec;
  font-size: 21px;
}

.report-label,
.info-label {
  display: block;
  color: #89948b;
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 1px;
}

.report-type h3 {
  margin: 5px 0 0;
  font-size: 15px;
}

.status-badge {
  padding: 7px 11px;
  border-radius: 20px;
  font-size: 11px;
  font-weight: 800;
}

.status-badge.open {
  background: #fff4d9;
  color: #875c00;
}

.status-badge.under-review {
  background: #e7f0fc;
  color: #245d9b;
}

.status-badge.resolved {
  background: #e5f3e9;
  color: #17643d;
}

.status-badge.dismissed {
  background: #edf0ed;
  color: #68736b;
}

.report-information {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 15px;
  margin-top: 20px;
  padding: 16px 0;
  border-top: 1px solid #edf0ed;
  border-bottom: 1px solid #edf0ed;
}

.report-information strong {
  display: block;
  margin-top: 7px;
  font-size: 13px;
  overflow-wrap: anywhere;
}

.report-footer {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 13px;
  color: #87938a;
  font-size: 11px;
}

.report-footer code {
  color: #526459;
  overflow-wrap: anywhere;
}

/* EMPTY AND ERROR STATES */

.message-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 38px 18px;
  border: 1px dashed #d8e2d9;
  border-radius: 13px;
  background: white;
  text-align: center;
}

.loading-icon {
  margin-bottom: 12px;
  font-size: 30px;
}

.message-card strong {
  color: #34453a;
  font-size: 15px;
}

.message-card p {
  max-width: 400px;
  color: #7b877e;
  font-size: 12px;
  line-height: 1.6;
}

.error-card {
  border-color: #efc8c4;
  background: #fffafa;
}

.error-card strong {
  color: #a32c24;
}

/* INFORMATION */

.information-card {
  display: flex;
  align-items: flex-start;
  gap: 13px;
  margin-top: 25px;
  padding: 18px;
  border: 1px solid #e8e6d5;
  border-radius: 12px;
  background: #fffdf3;
}

.information-card > span {
  font-size: 21px;
}

.information-card strong {
  color: #665c2b;
  font-size: 13px;
}

.information-card p {
  margin: 6px 0 0;
  color: #81784c;
  font-size: 12px;
  line-height: 1.6;
}

/* FOOTER */

.page-footer {
  margin-top: 40px;
  padding-top: 20px;
  border-top: 1px solid #e5ebe5;
  text-align: center;
}

.page-footer strong {
  color: #1b6b3a;
  font-size: 11px;
  letter-spacing: 2px;
}

.page-footer p {
  color: #87938a;
  font-size: 11px;
}

/* MOBILE */

@media (max-width: 650px) {
  .reports-page {
    padding: 20px 14px 35px;
  }

  .page-header h1 {
    font-size: 27px;
  }

  .summary-card {
    padding: 19px;
  }

  .stats-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .section-heading {
    align-items: flex-start;
    flex-direction: column;
  }

  .report-information {
    grid-template-columns: 1fr;
    gap: 13px;
  }

  .report-card {
    padding: 15px;
  }
}
</style>
