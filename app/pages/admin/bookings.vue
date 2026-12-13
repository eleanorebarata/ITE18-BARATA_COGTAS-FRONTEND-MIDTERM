
<script setup lang="ts">
import type { Booking } from '~/types/api'
import { useAdminService } from '~/services/admin'

definePageMeta({ middleware: ['auth', 'role'], role: 'admin' })

const service = useAdminService()

const bookings = ref<Booking[]>([])
const loading = ref(true)
const loadError = ref('')

const filters = reactive({
  search: '',
  status: '',
  transport: '',
  date: ''
})

async function load() {
  loading.value = true
  loadError.value = ''

  try {
    bookings.value = await service.bookings({})
  } catch (e) {
    loadError.value = toApiError(e).message
  } finally {
    loading.value = false
  }
}

onMounted(load)

const transports = computed(() =>
  [...new Set([
    'Tricycle',
    'Bao-bao',
    ...bookings.value.map(b => b.transport).filter(Boolean)
  ])]
)

const summary = computed(() => {
  const count = (value: string) =>
    bookings.value.filter(
      b => (b.status ?? '').toLowerCase() === value.toLowerCase()
    ).length

  return [
    { label: 'Pending', value: count('pending'), color: 'pending' },
    { label: 'Accepted', value: count('accepted'), color: 'accepted' },
    { label: 'Completed', value: count('completed'), color: 'completed' },
    { label: 'Cancelled', value: count('cancelled'), color: 'cancelled' }
  ]
})

const filteredBookings = computed(() => {
  const query = filters.search.trim().toLowerCase()

  return bookings.value.filter(b => {
    const searchable = [
      b.id,
      b.pickup,
      b.destination,
      b.transport,
      b.driver?.name,
      b.driver?.plateNumber
    ]

    const matchesSearch = !query ||
      searchable.some(value =>
        String(value ?? '').toLowerCase().includes(query)
      )

    const matchesStatus = !filters.status ||
      (b.status ?? '').toLowerCase() === filters.status.toLowerCase()

    const matchesTransport = !filters.transport ||
      b.transport === filters.transport

    const bookingDate = new Date(b.pickupAt)

    const dateValue = [
      bookingDate.getFullYear(),
      String(bookingDate.getMonth() + 1).padStart(2, '0'),
      String(bookingDate.getDate()).padStart(2, '0')
    ].join('-')

    const matchesDate = !filters.date || dateValue === filters.date

    return matchesSearch &&
      matchesStatus &&
      matchesTransport &&
      matchesDate
  }).sort((a, b) =>
    new Date(b.pickupAt).getTime() - new Date(a.pickupAt).getTime()
  )
})

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-PH', {
    dateStyle: 'medium',
    timeStyle: 'short'
  })

function clearFilters() {
  filters.search = ''
  filters.status = ''
  filters.transport = ''
  filters.date = ''
}
</script>

<template>
  <main class="bookings-page">

    <!-- PAGE HEADER -->
    <header class="page-header">
      <div>
        <p class="eyebrow">OPERATIONS</p>
        <h1>Bookings overview</h1>
        <p class="lead">
          Monitor and manage ride bookings across the campus.
        </p>
      </div>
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
          <strong>{{ loading ? '—' : stat.value }}</strong>
          <span>{{ stat.label }}</span>
        </div>
      </article>
    </section>

    <!-- FILTER PANEL -->
    <section class="filter-panel">
      <h2>Find bookings</h2>

      <div class="filter-grid">

        <div>
          <label for="booking-search">Search</label>
          <input
            id="booking-search"
            v-model="filters.search"
            type="search"
            placeholder="Search passenger, driver, route, or booking ID..."
          />
        </div>

        <div>
          <label for="booking-status">Status</label>
          <select id="booking-status" v-model="filters.status">
            <option value="">All statuses</option>
            <option value="Pending">Pending</option>
            <option value="Accepted">Accepted</option>
            <option value="Declined">Declined</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>

        <div>
          <label for="booking-transport">Transport</label>
          <select id="booking-transport" v-model="filters.transport">
            <option value="">All transport</option>
            <option
              v-for="t in transports"
              :key="t"
              :value="t"
            >
              {{ t }}
            </option>
          </select>
        </div>

        <div>
          <label for="booking-date">Date</label>
          <input
            id="booking-date"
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

    <!-- ERROR -->
    <div v-if="loadError" class="error-banner" role="alert">
      {{ loadError }}
      <button type="button" @click="load">Try again</button>
    </div>

    <!-- RESULTS HEADER -->
    <div class="results-header">
      <span>
        {{ loading
          ? 'Loading bookings...'
          : `${filteredBookings.length} record${filteredBookings.length === 1 ? '' : 's'}`
        }}
      </span>

      <span class="sort-label">Sorted by: Newest first</span>
    </div>

    <!-- LOADING -->
    <div v-if="loading" class="empty-state">
      Loading bookings...
    </div>

    <!-- EMPTY -->
    <div
      v-else-if="!loadError && !filteredBookings.length"
      class="empty-state"
    >
      <strong>No bookings found</strong>
      <p>There are no bookings matching your search or filters.</p>
    </div>

    <!-- BOOKING CARDS -->
    <section v-else-if="!loadError" class="bookings-grid">

      <article
        v-for="b in filteredBookings"
        :key="b.id"
        class="booking-card"
        :class="`booking-${(b.status ?? '').toLowerCase()}`"
      >

        <!-- STATUS AND BOOKING ID -->
        <div class="booking-top">
          <StatusBadge :status="b.status" />

          <span class="booking-id">
            BOOKING #{{ b.id }}
          </span>
        </div>

        <!-- ROUTE -->
        <div class="route-section">
          <h2>
            {{ b.pickup }}
            <span class="route-arrow">→</span>
            {{ b.destination }}
          </h2>
        </div>

        <!-- DATE AND PASSENGERS -->
        <div class="booking-meta">
          <span>{{ when(b.pickupAt) }}</span>

          <span class="meta-divider"></span>

          <span>{{ b.passengers }} passenger(s)</span>
        </div>

        <div class="booking-divider"></div>

        <!-- TRANSPORT AND DRIVER -->
        <div class="booking-details">

          <div class="transport-detail">
            <small>TRANSPORT</small>
            <strong>{{ b.transport }}</strong>
          </div>

          <div v-if="b.driver" class="driver-detail">
            <small>ASSIGNED DRIVER</small>
            <strong>{{ b.driver.name }}</strong>
            <span>
              {{ b.driver.plateNumber || 'No plate recorded' }}
            </span>
          </div>

          <div v-else class="driver-detail unassigned">
            <small>ASSIGNED DRIVER</small>
            <strong>Not yet assigned</strong>
          </div>

        </div>

      </article>

    </section>

  </main>
</template>

<style scoped>
.bookings-page {
  width: 100%;
  max-width: 1500px;
  margin: 0 auto;
  padding: 32px 42px 55px;
  box-sizing: border-box;
  color: #25392d;
}

/* HEADER */

.page-header {
  margin-bottom: 32px;
}

.eyebrow {
  margin: 0 0 10px;
  color: #39815a;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 1.5px;
}

.page-header h1 {
  margin: 0;
  font-size: clamp(28px, 3vw, 38px);
  font-weight: 800;
  color: #20352a;
}

.lead {
  margin-top: 12px;
  color: #77847b;
  font-size: 15px;
  line-height: 1.7;
}

/* SUMMARY */

.summary-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 22px;
  margin-bottom: 30px;
}

.summary-card {
  min-height: 115px;
  display: flex;
  align-items: center;
  padding: 25px;
  border-radius: 18px;
  box-sizing: border-box;
}

.summary-card.pending {
  background: #fff2d4;
  color: #946b16;
}

.summary-card.accepted {
  background: #e3f3e8;
  color: #17613d;
}

.summary-card.completed {
  background: #e2f1e2;
  color: #267340;
}

.summary-card.cancelled {
  background: #fbe5e4;
  color: #a44941;
}

.summary-info {
  display: grid;
  gap: 7px;
}

.summary-info strong {
  font-size: 34px;
  font-weight: 800;
  line-height: 1;
}

.summary-info span {
  font-size: 13px;
  font-weight: 700;
}

/* FILTER PANEL */

.filter-panel {
  padding: 30px;
  margin-bottom: 32px;
  border: 1px solid #edf0ec;
  border-radius: 19px;
  background: white;
  box-shadow: 0 6px 24px rgba(30,60,40,.045);
}

.filter-panel h2 {
  margin: 0 0 23px;
  font-size: 20px;
}

.filter-grid {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr 1fr;
  gap: 20px;
}

.filter-grid > div {
  min-width: 0;
}

.filter-grid label {
  display: block;
  margin-bottom: 10px;
  font-size: 13px;
  font-weight: 700;
}

.filter-grid input,
.filter-grid select {
  width: 100%;
  height: 53px;
  padding: 0 16px;
  box-sizing: border-box;
  border: 1px solid #dce4dc;
  border-radius: 12px;
  background: white;
  color: #25392d;
  font-family: inherit;
  font-size: 14px;
  outline: none;
}

.filter-grid input:focus,
.filter-grid select:focus {
  border-color: #17613d;
  box-shadow: 0 0 0 3px rgba(23,97,61,.09);
}

.filter-footer {
  display: flex;
  justify-content: flex-end;
  margin-top: 17px;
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

/* RESULTS */

.results-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: 25px 0 18px;
  color: #65766a;
  font-size: 14px;
  font-weight: 600;
}

.sort-label {
  color: #7b877e;
  font-size: 13px;
}

/* BOOKING CARDS */

.bookings-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 22px;
}

.booking-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 30px 32px 26px;
  box-sizing: border-box;
  border: 1px solid #edf0ec;
  border-bottom: 2px solid #17613d;
  border-radius: 19px;
  background: white;
  box-shadow: 0 7px 25px rgba(30,60,40,.055);
  transition: transform .2s ease, box-shadow .2s ease;
}

.booking-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 13px 28px rgba(30,60,40,.09);
}

.booking-pending {
  border-bottom-color: #e5ad28;
}

.booking-accepted {
  border-bottom-color: #17613d;
}

.booking-completed {
  border-bottom-color: #38844d;
}

.booking-cancelled,
.booking-declined {
  border-bottom-color: #bd423b;
}

/* BOOKING TOP */

.booking-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 24px;
}

.booking-id {
  color: #879389;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: .7px;
  overflow-wrap: anywhere;
}

/* ROUTE */

.route-section h2 {
  margin: 0;
  color: #25392d;
  font-size: clamp(19px, 2vw, 23px);
  font-weight: 800;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.route-arrow {
  margin: 0 10px;
  color: #17613d;
}

/* BOOKING META */

.booking-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 25px;
  margin-top: 20px;
  color: #65766a;
  font-size: 14px;
}

.meta-divider {
  width: 1px;
  height: 24px;
  background: #e3e9e3;
}

.booking-divider {
  height: 1px;
  margin: 25px 0;
  background: #e9eee9;
}

/* TRANSPORT AND DRIVER */

.booking-details {
  display: grid;
  grid-template-columns: 1fr 1.3fr;
  gap: 25px;
  align-items: stretch;
}

.transport-detail,
.driver-detail {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: flex-start;
  gap: 9px;
  min-width: 0;
}

.transport-detail {
  padding: 15px 0;
}

.driver-detail {
  padding: 20px 23px;
  border-radius: 15px;
  background: #f2f5f2;
}

.transport-detail small,
.driver-detail small {
  color: #7a877e;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: .8px;
}

.transport-detail strong,
.driver-detail strong {
  color: #25392d;
  font-size: 16px;
  overflow-wrap: anywhere;
}

.driver-detail span {
  color: #718075;
  font-size: 13px;
}

.unassigned {
  background: #f7f3e8;
}

/* ERROR AND EMPTY */

.error-banner {
  padding: 18px;
  margin: 18px 0;
  border-radius: 12px;
  background: #fbe9e7;
  color: #a44941;
  font-size: 14px;
}

.error-banner button {
  margin-left: 12px;
  border: 0;
  background: transparent;
  color: inherit;
  font-weight: 800;
  cursor: pointer;
}

.empty-state {
  padding: 60px 25px;
  border: 1px dashed #dce5dc;
  border-radius: 17px;
  background: white;
  color: #77847b;
  text-align: center;
  font-size: 14px;
}

.empty-state strong {
  color: #25392d;
  font-size: 18px;
}

.empty-state p {
  margin-bottom: 0;
  line-height: 1.7;
}

/* TABLET */

@media (max-width: 1100px) {
  .bookings-page {
    padding: 28px 25px 45px;
  }

  .summary-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .filter-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

/* MOBILE */

@media (max-width: 650px) {
  .bookings-page {
    padding: 23px 16px 35px;
  }

  .page-header {
    margin-bottom: 24px;
  }

  .page-header h1 {
    font-size: 27px;
  }

  .lead {
    font-size: 13px;
  }

  .summary-grid {
    gap: 12px;
    margin-bottom: 22px;
  }

  .summary-card {
    min-height: 90px;
    padding: 14px;
    border-radius: 14px;
  }

  .summary-info strong {
    font-size: 25px;
  }

  .summary-info span {
    font-size: 11px;
  }

  .filter-panel {
    padding: 19px;
    margin-bottom: 24px;
  }

  .filter-grid {
    grid-template-columns: 1fr;
    gap: 16px;
  }

  .filter-grid input,
  .filter-grid select {
    height: 49px;
  }

  .booking-card {
    padding: 21px 19px;
    border-radius: 16px;
  }

  .booking-top {
    margin-bottom: 19px;
  }

  .route-section h2 {
    font-size: 17px;
  }

  .booking-meta {
    gap: 13px;
    margin-top: 16px;
    font-size: 12px;
  }

  .booking-divider {
    margin: 20px 0;
  }

  .booking-details {
    grid-template-columns: 1fr;
    gap: 16px;
  }

  .transport-detail {
    padding: 8px 0;
  }

  .driver-detail {
    padding: 16px;
  }

  .results-header {
    font-size: 12px;
  }

  .sort-label {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .booking-card {
    transition: none;
  }

  .booking-card:hover {
    transform: none;
  }
}
</style>
