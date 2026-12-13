
<script setup lang="ts">
import type { AdminCancellation } from '~/types/api'
import { useAdminService } from '~/services/admin'

definePageMeta({ middleware: ['auth', 'role'], role: 'admin' })

const service = useAdminService()

const items = ref<AdminCancellation[]>([])
const loading = ref(true)
const loadError = ref('')
const banner = ref('')

// Filters
const filters = reactive({
  status: '',
  date: ''
})

async function load() {
  loading.value = true
  loadError.value = ''

  try {
    items.value = await service.cancellations()
  } catch (e) {
    loadError.value = toApiError(e).message
  } finally {
    loading.value = false
  }
}

onMounted(load)

// Warning state
const state = (c: AdminCancellation) => {
  if (c.strikeRemoved) return 'Warning removed'
  if (c.strikeCounted) return 'Warning counted'
  return 'No warning'
}

// Summary statistics
const summary = computed(() => [
  {
    label: 'Warnings counted',
    value: items.value.filter(c => c.strikeCounted && !c.strikeRemoved).length,
    color: 'pending'
  },
  {
    label: 'Warnings removed',
    value: items.value.filter(c => c.strikeRemoved).length,
    color: 'valid'
  },
  {
    label: 'Total cancellations',
    value: items.value.length,
    color: 'total'
  }
])

// Filter cancellations
const filteredItems = computed(() => {
  return items.value.filter(c => {
    const matchesStatus = !filters.status ||
      state(c) === filters.status

    const pickupDate = new Date(c.pickupAt)

    const formattedDate = [
      pickupDate.getFullYear(),
      String(pickupDate.getMonth() + 1).padStart(2, '0'),
      String(pickupDate.getDate()).padStart(2, '0')
    ].join('-')

    const matchesDate = !filters.date ||
      formattedDate === filters.date

    return matchesStatus && matchesDate
  })
})

function clearFilters() {
  filters.status = ''
  filters.date = ''
}

// Dialog
const dialog = ref<any>(null)
const target = ref<AdminCancellation | null>(null)
const dialogError = ref('')
const dialogBusy = ref(false)

function openDialog(c: AdminCancellation) {
  target.value = c
  dialogError.value = ''
  dialog.value?.open()
}

// Remove warning
async function confirm(p: { reasonCode: string; note: string }) {
  if (!target.value) return

  dialogBusy.value = true
  dialogError.value = ''

  try {
    await service.excuse(target.value.id, p)

    dialog.value?.close()
    banner.value = 'Warning removed successfully.'

    await load()
  } catch (e) {
    dialogError.value = toApiError(e).message
  } finally {
    dialogBusy.value = false
  }
}

// Date formatting
const when = (iso: string) =>
  new Date(iso).toLocaleString('en-PH', {
    dateStyle: 'medium',
    timeStyle: 'short'
  })

function statusClass(c: AdminCancellation) {
  if (c.strikeRemoved) return 'removed'
  if (c.strikeCounted) return 'counted'
  return 'none'
}
</script>

<template>
  <main class="cancellations-page">

    <!-- MAIN OVERVIEW CARD -->

    <section class="overview-card">

      <header class="page-header">
        <p class="eyebrow">POLICY REVIEW</p>

        <h1>Cancellation review</h1>

        <p class="page-description">
          These are rides cancelled after a driver accepted.
          Remove a warning when the reason was valid.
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

    <!-- FIND CANCELLATIONS -->

    <section class="filter-panel">

      <div class="filter-heading">
        <div>
          <h2>Find cancellations</h2>

          <p>
            Filter cancelled rides by warning status or date.
          </p>
        </div>
      </div>

      <div class="filter-grid">

        <div class="filter-field">
          <label for="c-status">Warning status</label>

          <select
            id="c-status"
            v-model="filters.status"
          >
            <option value="">All statuses</option>
            <option value="Warning counted">Warning counted</option>
            <option value="Warning removed">Warning removed</option>
            <option value="No warning">No warning</option>
          </select>
        </div>

        <div class="filter-field">
          <label for="c-date">Date</label>

          <input
            id="c-date"
            v-model="filters.date"
            type="date"
          />
        </div>

      </div>

      <div class="filter-footer">
        <button
          type="button"
          class="clear-button"
          @click="clearFilters"
        >
          Clear filters
        </button>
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
        {{ loading
          ? 'Loading cancellations...'
          : `${filteredItems.length} record${filteredItems.length === 1 ? '' : 's'}`
        }}
      </span>

      <span class="results-caption">
        Cancellation records
      </span>
    </div>

    <!-- LOADING -->

    <div v-if="loading" class="empty-state">
      Loading cancellations...
    </div>

    <!-- EMPTY STATE -->

    <div
      v-else-if="!loadError && !filteredItems.length"
      class="empty-state"
    >
      <div class="empty-content">

        <h3>
          {{ items.length
            ? 'No matching cancellations'
            : 'No cancellations to review'
          }}
        </h3>

        <p>
          {{ items.length
            ? 'Try changing your filters to see other cancellation records.'
            : 'Cancellations will appear here when a driver cancels an accepted ride.'
          }}
        </p>

      </div>
    </div>

    <!-- CANCELLATION CARDS -->

    <section
      v-else-if="!loadError"
      class="cancellations-grid"
    >

      <article
        v-for="c in filteredItems"
        :key="c.id"
        class="cancellation-card"
        :class="`card-${statusClass(c)}`"
      >

        <!-- CARD HEADER -->

        <div class="cancellation-header">

          <div>
            <span class="detail-label">PASSENGER</span>
            <h3>{{ c.passengerName }}</h3>
          </div>

          <span
            class="status-badge"
            :class="`badge-${statusClass(c)}`"
          >
            {{ state(c) }}
          </span>

        </div>

        <!-- ROUTE -->

        <div class="route-section">
          <span class="detail-label">CANCELLED ROUTE</span>
          <h4>{{ c.route }}</h4>
        </div>

        <!-- DATE -->

        <div class="cancellation-date">
          <span class="detail-label">PICKUP SCHEDULE</span>
          <span>{{ when(c.pickupAt) }}</span>
        </div>

        <!-- REASON -->

        <div class="reason-box">
          <span class="detail-label">CANCELLATION REASON</span>

          <p>{{ c.reason }}</p>

          <small v-if="c.note">
            {{ c.note }}
          </small>
        </div>

        <!-- ACTIONS -->

        <div
          v-if="c.strikeCounted && !c.strikeRemoved"
          class="card-actions"
        >
          <button
            type="button"
            class="btn-primary"
            @click="openDialog(c)"
          >
            Remove warning
          </button>
        </div>

      </article>

    </section>

    <!-- CONFIRMATION DIALOG -->

    <ReasonDialog
      ref="dialog"
      title="Remove this warning?"
      intro="The passenger's warning count goes down by one. If this lifts the suspension, the account becomes active again."
      :reasons="excuseReasons"
      confirm-label="Remove warning"
      tone="primary"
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

.cancellations-page {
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
  max-width: 800px;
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
  grid-template-columns: repeat(3, minmax(0, 1fr));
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

.summary-card.pending {
  background: #fff2d4;
  color: #946b16;
}

.summary-card.valid {
  background: #e3f3e8;
  color: #17613d;
}

.summary-card.total {
  background: #eaf1ef;
  color: #245d53;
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
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.filter-field {
  min-width: 0;
}

.filter-field label {
  display: block;
  margin-bottom: 10px;
  color: #35443a;
  font-size: 13px;
  font-weight: 700;
}

.filter-field input,
.filter-field select {
  width: 100%;
  height: 51px;
  padding: 0 15px;
  box-sizing: border-box;

  border: 1px solid #dce4dc;
  border-radius: 11px;

  background: #fff;
  color: #25392d;

  font-family: inherit;
  font-size: 14px;
  outline: none;

  transition: border-color .2s, box-shadow .2s;
}

.filter-field input:focus,
.filter-field select:focus {
  border-color: #17613d;
  box-shadow: 0 0 0 3px rgba(23, 97, 61, .09);
}

.filter-footer {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

.clear-button {
  padding: 9px 14px;
  border: 0;
  background: transparent;
  color: #17613d;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.clear-button:hover {
  text-decoration: underline;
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
   CANCELLATION GRID
================================= */

.cancellations-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: stretch;
  gap: 23px;
}

/* =================================
   CANCELLATION CARD
================================= */

.cancellation-card {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 25px;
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

.cancellation-card::after {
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

.card-counted::after {
  background: #e5ad28;
}

.card-removed::after {
  background: #17613d;
}

.card-none::after {
  background: #8ba49a;
}

.cancellation-card:hover {
  transform: translateY(-4px);
  border-color: #d2e3d6;
  box-shadow: 0 14px 30px rgba(30, 60, 40, .10);
}

.cancellation-card:hover::after {
  left: 20px;
  right: 20px;
}

/* CARD HEADER */

.cancellation-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 13px;
  margin-bottom: 24px;
}

.cancellation-header h3 {
  margin: 6px 0 0;
  color: #25392d;
  font-size: 17px;
  font-weight: 800;
  overflow-wrap: anywhere;
}

.detail-label {
  display: block;
  color: #879389;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: .8px;
}

/* STATUS BADGES */

.status-badge {
  display: inline-flex;
  align-items: center;
  padding: 7px 13px;
  border-radius: 30px;
  font-size: 11px;
  font-weight: 800;
  white-space: nowrap;
}

.badge-counted {
  background: #fff0c9;
  color: #946b16;
}

.badge-removed {
  background: #dff0e5;
  color: #17613d;
}

.badge-none {
  background: #eaf0ec;
  color: #52665a;
}

/* ROUTE */

.route-section {
  padding-bottom: 19px;
  margin-bottom: 18px;
  border-bottom: 1px solid #e9eee9;
}

.route-section h4 {
  margin: 9px 0 0;
  color: #25392d;
  font-size: 18px;
  font-weight: 800;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

/* DATE */

.cancellation-date {
  display: grid;
  gap: 8px;
  margin-bottom: 20px;
}

.cancellation-date > span:last-child {
  color: #65766a;
  font-size: 13px;
}

/* REASON BOX */

.reason-box {
  padding: 18px;
  margin-bottom: 19px;
  border-radius: 13px;
  background: #f3f6f3;
}

.reason-box p {
  margin: 9px 0 0;
  color: #43564a;
  font-size: 13px;
  line-height: 1.7;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.reason-box small {
  display: block;
  margin-top: 10px;
  color: #77847b;
  font-size: 12px;
  line-height: 1.6;
}

/* ACTION BUTTON */

.card-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: auto;
  padding-top: 4px;
}

.card-actions button {
  min-height: 42px;
  padding: 0 19px;

  border: 1px solid #b6cfc0;
  border-radius: 30px;

  background: #fff;
  color: #17613d;

  font-family: inherit;
  font-size: 12px;
  font-weight: 700;

  cursor: pointer;

  transition:
    background .2s ease,
    transform .2s ease,
    box-shadow .2s ease;
}

.card-actions button:hover {
  transform: translateY(-2px);
  background: #edf6ef;
  box-shadow: 0 5px 12px rgba(23, 97, 61, .08);
}

.btn-primary {
  flex: 1;
}

/* NOTIFICATIONS */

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
  border: 0;
  background: transparent;
  color: inherit;
  font-weight: 800;
  cursor: pointer;
}

/* EMPTY STATE */

.empty-state {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 185px;
  padding: 35px 25px;
  box-sizing: border-box;

  border: 1px solid #edf0ec;
  border-radius: 18px;

  background: #fff;
  box-shadow: 0 6px 22px rgba(30, 60, 40, .04);

  text-align: center;
}

.empty-content h3 {
  margin: 0 0 10px;
  color: #17613d;
  font-size: 20px;
  font-weight: 800;
}

.empty-content p {
  max-width: 520px;
  margin: 0;
  color: #77847b;
  font-size: 13px;
  line-height: 1.7;
}

/* =================================
   TABLET
================================= */

@media (max-width: 1050px) {
  .summary-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 14px;
  }

  .cancellations-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

/* =================================
   MOBILE - HORIZONTAL SCROLL
================================= */

@media (max-width: 650px) {

  .cancellations-page {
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

  /* CANCELLATION CARDS */

  .cancellations-grid {
    grid-template-columns: 1fr;
    gap: 16px;
  }

  .cancellation-card {
    padding: 21px 18px;
  }

  .cancellation-card:hover,
  .summary-card:hover {
    transform: none;
  }

  .results-caption {
    display: none;
  }
}

/* SMALL MOBILE SCREENS */

@media (max-width: 380px) {

  .summary-grid {
    grid-auto-columns: 90%;
  }

  .overview-card {
    padding: 19px 13px;
  }

}

/* REDUCED MOTION */

@media (prefers-reduced-motion: reduce) {
  .overview-card,
  .summary-card,
  .filter-panel,
  .cancellation-card,
  .card-actions button {
    transition: none;
  }

  .cancellation-card:hover,
  .summary-card:hover,
  .card-actions button:hover {
    transform: none;
  }
}

/* =================================
   MOBILE HORIZONTAL SUMMARY SCROLL
================================= */

@media (max-width: 550px) {

  /* BOOKING STATUS SUMMARY */

  .stats-grid {
    display: grid;
    grid-template-columns: unset;
    grid-auto-flow: column;
    grid-auto-columns: 82%;
    gap: 13px;

    overflow-x: auto;
    overflow-y: hidden;

    padding: 4px 2px 14px;
    margin: 0 -2px;

    scroll-snap-type: x mandatory;
    scroll-behavior: smooth;
    -webkit-overflow-scrolling: touch;

    scrollbar-width: thin;
    scrollbar-color: #b6cfc0 transparent;
  }

  /* ACCOUNT SUMMARY */

  .account-grid {
    display: grid;
    grid-template-columns: unset;
    grid-auto-flow: column;
    grid-auto-columns: 82%;
    gap: 13px;

    overflow-x: auto;
    overflow-y: hidden;

    padding: 4px 2px 14px;
    margin: 0 -2px;

    scroll-snap-type: x mandatory;
    scroll-behavior: smooth;
    -webkit-overflow-scrolling: touch;

    scrollbar-width: thin;
    scrollbar-color: #b6cfc0 transparent;
  }

  /* CARD ALIGNMENT */

  .stats-grid > .stat-card,
  .account-grid > .account-card {
    min-width: 0;
    scroll-snap-align: start;
  }

  /* SCROLLBAR */

  .stats-grid::-webkit-scrollbar,
  .account-grid::-webkit-scrollbar {
    height: 4px;
  }

  .stats-grid::-webkit-scrollbar-track,
  .account-grid::-webkit-scrollbar-track {
    background: transparent;
  }

  .stats-grid::-webkit-scrollbar-thumb,
  .account-grid::-webkit-scrollbar-thumb {
    background: #b6cfc0;
    border-radius: 20px;
  }
}

/* EXTRA SMALL MOBILE */

@media (max-width: 380px) {
  .stats-grid,
  .account-grid {
    grid-auto-columns: 88%;
  }
}

/* TOUCH DEVICES */

@media (hover: none) {
  .stat-card:hover,
  .account-card:hover {
    transform: none;
  }
}

/* REDUCED MOTION */

@media (prefers-reduced-motion: reduce) {
  .stats-grid,
  .account-grid {
    scroll-behavior: auto;
  }
}


</style>
