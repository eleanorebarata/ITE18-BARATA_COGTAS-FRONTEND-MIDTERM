
<script setup lang="ts">
import type { AdminUser, Booking, Place } from '~/types/api'
import { useAdminService } from '~/services/admin'

definePageMeta({
  middleware: ['auth', 'role'],
  role: 'admin'
})

const auth = useAuthStore()
const service = useAdminService()

const loading = ref(true)
const loadError = ref('')
const users = ref<AdminUser[]>([])
const places = ref<Place[]>([])
const bookings = ref<Booking[]>([])

async function loadDashboard() {
  loading.value = true
  loadError.value = ''

  try {
    const [u, p, b] = await Promise.all([
      service.users({}),
      service.places(),
      service.bookings({})
    ])

    users.value = u
    places.value = p
    bookings.value = b
  } catch (e) {
    loadError.value = toApiError(e).message
  } finally {
    loading.value = false
  }
}

onMounted(loadDashboard)

const today = computed(() =>
  new Date().toLocaleDateString('en-PH', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  })
)

const pendingDrivers = computed(() =>
  users.value.filter(u =>
    u.role === 'driver' &&
    !u.plateVerified &&
    u.status === 'active'
  ).length
)

const totalDrivers = computed(() =>
  users.value.filter(u => u.role === 'driver').length
)

const totalPassengers = computed(() =>
  users.value.filter(u => u.role === 'passenger').length
)

const activePlaces = computed(() =>
  places.value.filter(p => p.active !== false).length
)

const bookingStats = computed(() => [
  {
    label: 'Pending',
    value: bookings.value.filter(b => b.status === 'Pending').length,
    color: 'gold'
  },
  {
    label: 'Accepted',
    value: bookings.value.filter(b => b.status === 'Accepted').length,
    color: 'blue'
  },
  {
    label: 'Completed',
    value: bookings.value.filter(b => b.status === 'Completed').length,
    color: 'green'
  },
  {
    label: 'Cancelled / Declined',
    value: bookings.value.filter(b =>
      ['Cancelled', 'Declined'].includes(b.status)
    ).length,
    color: 'red'
  }
])

const recentBookings = computed(() =>
  [...bookings.value]
    .sort((a, b) =>
      new Date(b.pickupAt).getTime() -
      new Date(a.pickupAt).getTime()
    )
    .slice(0, 5)
)

const when = (iso: string) =>
  new Date(iso).toLocaleDateString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  })

function statusClass(status: string) {
  return status.toLowerCase()
}
</script>

<template>
  <main class="dashboard">

    <!-- WELCOME BANNER -->
    <header class="welcome-banner">
      <div class="welcome-content">
        <span class="welcome-label">CSU MOBILITY · ADMINISTRATION</span>
        <h1>Good day, {{ auth.user?.name ?? 'Admin' }}!</h1>
        <p>Welcome back! Here's what's happening in your campus mobility system.</p>
        <span class="welcome-date">{{ today }}</span>
      </div>
    </header>

    <section v-if="loadError" class="error-card" role="alert">
      <strong>Unable to load dashboard</strong>
      <p>{{ loadError }}</p>
      <button type="button" @click="loadDashboard">Try again</button>
    </section>

    <template v-else>

      <!-- QUICK ACTIONS -->
      <section class="section">
        <div class="section-heading">
          <div>
            <span class="eyebrow">SHORTCUTS</span>
            <h2>Quick actions</h2>
          </div>
        </div>

        <div class="quick-grid">
          <NuxtLink to="/admin/transport" class="quick-card pickup">
            <strong>Add pickup point</strong>
            <small>Manage campus locations</small>
          </NuxtLink>

          <NuxtLink to="/admin/transport?tab=fares" class="quick-card fares">
            <strong>Update fares</strong>
            <small>Manage transport fare rules</small>
          </NuxtLink>

          <NuxtLink to="/admin/bookings" class="quick-card booking">
            <strong>View bookings</strong>
            <small>Monitor ride reservations</small>
          </NuxtLink>
        </div>
      </section>

      <!-- DRIVER VERIFICATION -->
      <section class="verification-card">
        <div>
          <span class="eyebrow">ATTENTION REQUIRED</span>
          <h2>Driver verification</h2>
          <p>
            {{ loading ? 'Checking records...' :
              `${pendingDrivers} driver(s) waiting for plate verification.` }}
          </p>
        </div>

        <div class="verification-action">
          <strong>{{ loading ? '—' : pendingDrivers }}</strong>
          <NuxtLink to="/admin/users?plate=unverified">
            Review drivers
          </NuxtLink>
        </div>
      </section>

      <!-- BOOKING STATISTICS -->
      <section class="section">
        <div class="section-heading">
          <div>
            <span class="eyebrow">BOOKING OVERVIEW</span>
            <h2>Booking status summary</h2>
            <p>Overview of ride reservations.</p>
          </div>

          <NuxtLink to="/admin/bookings" class="view-link">
            View all
          </NuxtLink>
        </div>

        <div class="stats-grid">
          <article
            v-for="stat in bookingStats"
            :key="stat.label"
            class="stat-card"
            :class="stat.color"
          >
            <span>{{ stat.label }}</span>
            <strong>{{ loading ? '—' : stat.value }}</strong>
            <small>Booking records</small>
          </article>
        </div>
      </section>

      <!-- ACCOUNT SUMMARY -->
      <section class="section">
        <div class="section-heading">
          <div>
            <span class="eyebrow">USER MANAGEMENT</span>
            <h2>Accounts</h2>
          </div>

          <NuxtLink to="/admin/users" class="view-link">
            Manage accounts
          </NuxtLink>
        </div>

        <div class="account-grid">
          <article class="account-card">
            <span>Passengers</span>
            <strong>{{ loading ? '—' : totalPassengers }}</strong>
            <small>Registered passenger accounts</small>
          </article>

          <article class="account-card">
            <span>Drivers</span>
            <strong>{{ loading ? '—' : totalDrivers }}</strong>
            <small>Registered driver accounts</small>
          </article>

          <article class="account-card">
            <span>Pickup points</span>
            <strong>{{ loading ? '—' : activePlaces }}</strong>
            <small>Active campus locations</small>
          </article>
        </div>
      </section>

      <!-- RECENT BOOKINGS -->
      <section class="section">
        <div class="section-heading">
          <div>
            <span class="eyebrow">LATEST ACTIVITY</span>
            <h2>Recent bookings</h2>
          </div>

          <NuxtLink to="/admin/bookings" class="view-link">
            View all
          </NuxtLink>
        </div>

        <div v-if="loading" class="empty-card">
          Loading recent bookings...
        </div>

        <div v-else-if="!recentBookings.length" class="empty-card">
          <strong>No bookings yet</strong>
          <p>New booking records will appear here.</p>
        </div>

        <div v-else class="recent-list">
          <article
            v-for="booking in recentBookings"
            :key="booking.id"
            class="recent-card"
          >
            <div class="recent-info">
              <strong>{{ booking.pickup }} → {{ booking.destination }}</strong>
              <small>
                {{ when(booking.pickupAt) }} ·
                {{ booking.passengers }} passenger(s)
              </small>
            </div>

            <span class="status" :class="statusClass(booking.status)">
              {{ booking.status }}
            </span>
          </article>
        </div>
      </section>

      <!-- PICKUP POINTS -->
      <section class="section">
        <div class="section-heading">
          <div>
            <span class="eyebrow">TRANSPORT MANAGEMENT</span>
            <h2>Pickup points</h2>
            <p>Managed campus locations.</p>
          </div>

          <NuxtLink to="/admin/transport" class="view-link">
            Manage locations
          </NuxtLink>
        </div>

        <div v-if="loading" class="empty-card">
          Loading pickup points...
        </div>

        <div v-else-if="!places.length" class="empty-card">
          <strong>No pickup points available</strong>
          <p>Add your first campus pickup point.</p>
        </div>

        <div v-else class="places-list">
          <article
            v-for="place in places"
            :key="place.id"
            class="place-card"
          >
            <div class="place-info">
              <strong>{{ place.name }}</strong>
              <small>{{ place.lat }}, {{ place.lng }}</small>
            </div>

            <span
              class="place-status"
              :class="{ inactive: place.active === false }"
            >
              {{ place.active === false ? 'Inactive' : 'Active' }}
            </span>
          </article>
        </div>
      </section>

      <footer class="dashboard-footer">
        <strong>CSU MOBILITY</strong>
        <span>Administration Dashboard</span>
      </footer>

    </template>
  </main>
</template>

<style scoped>
.dashboard {
  max-width: 1400px;
  min-height: 100vh;
  margin: 0 auto;
  padding: 30px;
  color: #25392d;
  background: #f7f9f6;
}

.dashboard * {
  box-sizing: border-box;
}

/* WELCOME BANNER WITH CAMPUS PHOTO */

.welcome-banner {
  position: relative;
  overflow: hidden;
  min-height: 230px;
  display: flex;
  align-items: center;
  padding: 35px;
  margin-bottom: 32px;
  border-radius: 18px;
  background:
    linear-gradient(
      90deg,
      rgba(13, 61, 39, 0.88),
      rgba(13, 61, 39, 0.48)
    ),
    url('/campus-bg.jpg');
  background-size: cover;
  background-position: center;
  color: white;
}

.welcome-content {
  max-width: 650px;
}

.welcome-label {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 2px;
  color: #e9ce83;
}

.welcome-banner h1 {
  margin: 13px 0 9px;
  font-size: clamp(26px, 4vw, 38px);
  font-weight: 800;
}

.welcome-banner p {
  margin: 0 0 17px;
  color: #edf5ef;
  font-size: 14px;
  line-height: 1.6;
}

.welcome-date {
  font-size: 12px;
  color: #e9ce83;
}

/* GENERAL SECTIONS */

.eyebrow {
  display: block;
  color: #39815a;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 1.4px;
}

.section {
  margin-top: 32px;
}

.section-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 17px;
}

.section-heading h2 {
  margin: 6px 0;
  font-size: 20px;
}

.section-heading p {
  margin: 0;
  color: #78867b;
  font-size: 13px;
}

.view-link {
  color: #17613d;
  font-size: 12px;
  font-weight: 700;
  text-decoration: none;
}

/* QUICK ACTIONS */

.quick-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.quick-card {
  display: grid;
  align-content: center;
  gap: 9px;
  min-height: 110px;
  padding: 23px;
  border: 1px solid #e6ebe5;
  border-radius: 14px;
  background: white;
  color: #25392d;
  text-decoration: none;
  transition: .2s;
}

.quick-card:hover {
  background: #f7faf5;
  border-color: #17613d;
}

.quick-card strong {
  font-size: 15px;
}

.quick-card small {
  color: #78867b;
  font-size: 12px;
}

.pickup { border-bottom: 3px solid #17613d; }
.fares { border-bottom: 3px solid #e8bd53; }
.booking { border-bottom: 3px solid #6596c4; }

/* DRIVER VERIFICATION */

.verification-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 15px;
  margin-top: 28px;
  padding: 23px;
  border: 1px solid #f0e0b4;
  border-radius: 15px;
  background: #fff8e4;
}

.verification-card h2 {
  margin: 7px 0;
  font-size: 17px;
}

.verification-card p {
  margin: 0;
  color: #806d3e;
  font-size: 12px;
}

.verification-action {
  display: grid;
  justify-items: end;
  gap: 6px;
}

.verification-action strong {
  color: #946b16;
  font-size: 27px;
}

.verification-action a {
  color: #17613d;
  font-size: 12px;
  font-weight: 700;
  text-decoration: none;
}

/* BOOKING STATISTICS */

.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 15px;
}

.stat-card {
  display: grid;
  gap: 10px;
  padding: 20px;
  border: 1px solid #e6ebe5;
  border-radius: 14px;
  background: white;
}

.stat-card > span {
  color: #78867b;
  font-size: 12px;
  font-weight: 600;
}

.stat-card > strong {
  font-size: 31px;
}

.stat-card > small {
  color: #879389;
  font-size: 10px;
}

.stat-card.gold { border-top: 3px solid #e8bd53; }
.stat-card.blue { border-top: 3px solid #6596c4; }
.stat-card.green { border-top: 3px solid #399365; }
.stat-card.red { border-top: 3px solid #d77c75; }

/* ACCOUNT SUMMARY */

.account-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 15px;
}

.account-card {
  display: grid;
  gap: 9px;
  padding: 23px;
  border: 1px solid #e6ebe5;
  border-radius: 14px;
  background: white;
}

.account-card span {
  color: #78867b;
  font-size: 12px;
  font-weight: 600;
}

.account-card strong {
  color: #17613d;
  font-size: 30px;
}

.account-card small {
  color: #879389;
  font-size: 11px;
}

/* RECENT BOOKINGS AND PICKUP POINTS */

.recent-list,
.places-list {
  overflow: hidden;
  border: 1px solid #e6ebe5;
  border-radius: 14px;
  background: white;
}

.recent-card,
.place-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 15px;
  padding: 17px 20px;
  border-bottom: 1px solid #edf0ec;
}

.recent-card:last-child,
.place-card:last-child {
  border-bottom: none;
}

.recent-info,
.place-info {
  display: grid;
  gap: 6px;
  min-width: 0;
}

.recent-info strong,
.place-info strong {
  font-size: 13px;
  overflow-wrap: anywhere;
}

.recent-info small,
.place-info small {
  color: #849087;
  font-size: 11px;
}

.status,
.place-status {
  flex-shrink: 0;
  padding: 6px 11px;
  border-radius: 20px;
  background: #edf1ed;
  color: #66736a;
  font-size: 10px;
  font-weight: 700;
}

.status.pending { background: #fff2d6; color: #916516; }
.status.accepted { background: #e7eff9; color: #386b9b; }
.status.completed { background: #e4f2e8; color: #17613d; }
.status.cancelled,
.status.declined { background: #f9e9e7; color: #a44941; }

.place-status {
  background: #e5f3e9;
  color: #17613d;
}

.place-status.inactive {
  background: #f1eeee;
  color: #777;
}

/* EMPTY AND ERROR */

.empty-card {
  padding: 32px;
  border: 1px dashed #dce5dc;
  border-radius: 14px;
  background: white;
  color: #77847b;
  text-align: center;
  font-size: 13px;
}

.empty-card strong { color: #25392d; }
.empty-card p { margin-bottom: 0; }

.error-card {
  padding: 18px;
  border-radius: 12px;
  background: #fbeaea;
  color: #9b1c1c;
}

.error-card button {
  padding: 9px 15px;
  border: 1px solid #9b1c1c;
  border-radius: 8px;
  background: white;
  color: #9b1c1c;
  cursor: pointer;
}

/* FOOTER */

.dashboard-footer {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 40px;
  padding-top: 20px;
  border-top: 1px solid #e5ebe5;
  color: #65766a;
  font-size: 10px;
}

.dashboard-footer strong {
  color: #17613d;
  letter-spacing: 1.5px;
}

/* RESPONSIVE */

@media (max-width: 850px) {
  .dashboard { padding: 22px; }
  .quick-grid { grid-template-columns: 1fr; }
  .stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (max-width: 550px) {
  .dashboard { padding: 18px 14px 30px; }

  .welcome-banner {
    min-height: 210px;
    padding: 24px 20px;
    background-position: center;
  }

  .account-grid { grid-template-columns: 1fr; }

  .verification-card {
    align-items: flex-start;
  }

  .recent-card,
  .place-card {
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .recent-card .status,
  .place-card .place-status {
    margin-left: auto;
  }

  .section-heading h2 { font-size: 18px; }
}


/* =================================
   MOBILE HORIZONTAL CARD SCROLLING
================================= */

@media (max-width: 550px) {

  /* BOOKING STATUS CARDS */

  .stats-grid {
    display: flex !important;
    flex-wrap: nowrap !important;
    width: 100%;
    gap: 14px;

    overflow-x: auto !important;
    overflow-y: hidden;

    padding: 5px 3px 16px;
    margin: 0;

    scroll-snap-type: x mandatory;
    scroll-behavior: smooth;
    -webkit-overflow-scrolling: touch;

    scrollbar-width: thin;
    scrollbar-color: #b6cfc0 transparent;
  }

  .stats-grid > .stat-card {
    flex: 0 0 82%;
    min-width: 0;
    scroll-snap-align: start;
  }

  /* ACCOUNT CARDS */

  .account-grid {
    display: flex !important;
    flex-wrap: nowrap !important;
    width: 100%;
    gap: 14px;

    overflow-x: auto !important;
    overflow-y: hidden;

    padding: 5px 3px 16px;
    margin: 0;

    scroll-snap-type: x mandatory;
    scroll-behavior: smooth;
    -webkit-overflow-scrolling: touch;

    scrollbar-width: thin;
    scrollbar-color: #b6cfc0 transparent;
  }

  .account-grid > .account-card {
    flex: 0 0 82%;
    min-width: 0;
    scroll-snap-align: start;
  }

  /* VISIBLE SCROLLBAR */

  .stats-grid::-webkit-scrollbar,
  .account-grid::-webkit-scrollbar {
    height: 4px;
  }

  .stats-grid::-webkit-scrollbar-thumb,
  .account-grid::-webkit-scrollbar-thumb {
    background: #b6cfc0;
    border-radius: 20px;
  }
}

/* SMALL PHONES */

@media (max-width: 380px) {
  .stats-grid > .stat-card,
  .account-grid > .account-card {
    flex-basis: 88%;
  }
}

/* REDUCED MOTION */

@media (prefers-reduced-motion: reduce) {
  .stats-grid,
  .account-grid {
    scroll-behavior: auto;
  }
}

/* =================================
   QUICK ACTIONS HORIZONTAL SCROLL
================================= */

@media (max-width: 550px) {

  .quick-grid {
    display: flex !important;
    flex-wrap: nowrap !important;
    width: 100%;
    gap: 14px;

    overflow-x: auto !important;
    overflow-y: hidden;

    padding: 5px 3px 16px;
    margin: 0;

    scroll-snap-type: x mandatory;
    scroll-behavior: smooth;
    -webkit-overflow-scrolling: touch;

    scrollbar-width: thin;
    scrollbar-color: #b6cfc0 transparent;
  }

  .quick-grid > .quick-card {
    flex: 0 0 82%;
    min-width: 0;
    min-height: 110px;
    scroll-snap-align: start;
  }

  .quick-grid::-webkit-scrollbar {
    height: 4px;
  }

  .quick-grid::-webkit-scrollbar-thumb {
    background: #b6cfc0;
    border-radius: 20px;
  }
}

/* SMALL PHONES */

@media (max-width: 380px) {
  .quick-grid > .quick-card {
    flex-basis: 88%;
  }
}

</style>
