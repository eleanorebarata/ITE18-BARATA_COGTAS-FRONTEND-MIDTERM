
<script setup lang="ts">
import type { AdminUser } from '~/types/api'
import { useAdminService } from '~/services/admin'

definePageMeta({ middleware: ['auth', 'role'], role: 'admin' })

const route = useRoute()
const service = useAdminService()
const auth = useAuthStore()

const users = ref<AdminUser[]>([])
const loading = ref(true)
const loadError = ref('')
const banner = ref('')

const filters = reactive({
  role: '',
  status: '',
  q: '',
  plate: route.query.plate === 'unverified' ? 'unverified' : ''
})

async function load() {
  loading.value = true

  try {
    const query = Object.fromEntries(
      Object.entries({
        role: filters.role,
        status: filters.status,
        q: filters.q.trim()
      }).filter(([, v]) => v)
    )

    users.value = await service.users(query)
    loadError.value = ''
  } catch (e) {
    loadError.value = toApiError(e).message
  } finally {
    loading.value = false
  }
}

onMounted(load)

watch(() => [filters.role, filters.status], load)

let timer: ReturnType<typeof setTimeout>

watch(() => filters.q, () => {
  clearTimeout(timer)
  timer = setTimeout(load, 300)
})

const shown = computed(() =>
  filters.plate === 'unverified'
    ? users.value.filter(u => u.role === 'driver' && !u.plateVerified)
    : users.value
)

const accountStats = computed(() => [
  {
    label: 'Active accounts',
    value: users.value.filter(u => u.status === 'active').length,
    color: 'active'
  },
  {
    label: 'Suspended accounts',
    value: users.value.filter(u => u.status === 'suspended').length,
    color: 'suspended'
  },
  {
    label: 'Deactivated accounts',
    value: users.value.filter(u => u.status === 'deactivated').length,
    color: 'deactivated'
  }
])

const dialog = ref<any>(null)
const target = ref<AdminUser | null>(null)
const mode = ref<'deactivate' | 'reactivate'>('deactivate')
const dialogError = ref('')
const dialogBusy = ref(false)

const dialogReasons = computed(() =>
  mode.value === 'deactivate' ? deactivateReasons : reactivateReasons
)

const dialogTitle = computed(() =>
  `${mode.value === 'deactivate' ? 'Deactivate' : 'Reactivate'} ${target.value?.name ?? ''}?`
)

const dialogIntro = computed(() =>
  mode.value === 'deactivate'
    ? 'This user will not be able to log in. Their booking history is kept, and you can reactivate the account later.'
    : 'This user will be able to log in again.'
)

function openStatus(u: AdminUser, m: 'deactivate' | 'reactivate') {
  target.value = u
  mode.value = m
  dialogError.value = ''
  dialog.value?.open()
}

async function confirmStatus(p: { reasonCode: string; note: string }) {
  if (!target.value) return

  dialogBusy.value = true
  dialogError.value = ''

  try {
    const updated = await service.setStatus(target.value.id, {
      status: mode.value === 'deactivate' ? 'deactivated' : 'active',
      reasonCode: p.reasonCode,
      note: p.note
    })

    dialog.value?.close()
    banner.value = `${updated.name} is now ${updated.status}.`
    await load()
  } catch (e) {
    dialogError.value = toApiError(e).message
  } finally {
    dialogBusy.value = false
  }
}

async function togglePlate(u: AdminUser) {
  banner.value = ''

  try {
    const updated = await service.verifyPlate(u.id, !u.plateVerified)
    banner.value = `${updated.name}'s plate is now ${updated.plateVerified ? 'verified' : 'not verified'}.`
    await load()
  } catch (e) {
    banner.value = toApiError(e).message
  }
}

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(word => word[0]!.toUpperCase())
    .join('')
}
</script>

<template>
  <main class="users-page">

    <!-- MAIN OVERVIEW CARD -->

    <section class="overview-panel">

      <header class="page-header">
        <span class="eyebrow">ACCOUNT MANAGEMENT</span>

        <h1>Users and drivers</h1>

        <p>
          Manage passenger and driver accounts. Deactivate accounts instead
          of deleting them to keep booking history.
        </p>
      </header>

      <!-- SUMMARY CARDS -->

      <section class="summary-grid">

        <article
          v-for="stat in accountStats"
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

    </section>

    <!-- FILTER PANEL -->

    <section class="filter-panel">
      <h2>Find accounts</h2>

      <div class="filter-grid">

        <div class="search-field">
          <label for="user-search">Search</label>
          <input
            id="user-search"
            v-model="filters.q"
            type="search"
            placeholder="Search name, email, or plate number..."
          />
        </div>

        <div>
          <label for="role-filter">Role</label>
          <select id="role-filter" v-model="filters.role">
            <option value="">All roles</option>
            <option value="passenger">Passengers</option>
            <option value="driver">Drivers</option>
            <option value="admin">Admins</option>
          </select>
        </div>

        <div>
          <label for="status-filter">Status</label>
          <select id="status-filter" v-model="filters.status">
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="deactivated">Deactivated</option>
          </select>
        </div>

        <div>
          <label for="plate-filter">Plate verification</label>
          <select id="plate-filter" v-model="filters.plate">
            <option value="">All plates</option>
            <option value="unverified">Not verified</option>
          </select>
        </div>

      </div>
    </section>

    <!-- NOTIFICATIONS -->

    <p v-if="banner" class="success-banner" role="status">
      {{ banner }}
    </p>

    <p v-if="loadError" class="error-banner" role="alert">
      {{ loadError }}
      <button type="button" @click="load">Try again</button>
    </p>

    <!-- RESULTS HEADER -->

    <div class="results-header">
      <span>
        {{ loading ? 'Loading accounts...' : `${shown.length} records` }}
      </span>
    </div>

    <!-- LOADING -->

    <div v-if="loading" class="empty-state">
      Loading accounts...
    </div>

    <!-- EMPTY -->

    <div v-else-if="!loadError && !shown.length" class="empty-state">
      <strong>No accounts found</strong>
      <p>Try changing your search or filters.</p>
    </div>

    <!-- USER CARDS -->

    <section v-else-if="!loadError" class="users-grid">

      <article
        v-for="u in shown"
        :key="u.id"
        class="user-card"
        :class="`card-${u.status}`"
      >

        <!-- USER HEADER -->

        <div class="user-card-header">

          <div class="user-identity">

            <div
              class="user-avatar"
              :class="`avatar-${u.status}`"
            >
              {{ initials(u.name) }}
            </div>

            <div class="user-info">
              <strong>
                {{ u.name }}
                <span v-if="u.id === auth.user?.id" class="you-label">(you)</span>
              </strong>

              <span>{{ u.email }}</span>
            </div>

          </div>

          <span class="status-badge" :class="`badge-${u.status}`">
            {{ u.status }}
          </span>

        </div>

        <!-- USER DETAILS -->

        <div class="user-details">

          <div class="detail-row">
            <span>Role</span>
            <strong>{{ u.role }}</strong>
          </div>

          <div class="detail-row">
            <span>Status</span>
            <strong>{{ u.status }}</strong>
          </div>

        </div>

        <!-- DRIVER PLATE -->

        <div v-if="u.role === 'driver'" class="plate-box">
          <div>
            <small>PLATE NUMBER</small>
            <strong>{{ u.plateNumber || 'No plate recorded' }}</strong>

                      <span :class="u.plateVerified ? 'verified' : 'unverified'">
              {{ u.plateVerified ? 'Verified' : 'Not verified' }}
            </span>

            <details v-if="u.plateProof">
              <summary>View plate photo</summary>
              <img :src="u.plateProof" :alt="`Plate photo of ${u.name}`"
                   style="margin-top: 8px; max-width: 100%; border-radius: 10px" />
            </details>
            <small v-else>No photo uploaded</small>
          </div>
        </div>

        <!-- ACTION BUTTONS -->

        <div class="card-actions">

          <button
            v-if="u.role === 'driver'"
            type="button"
            class="btn-outline"
            @click="togglePlate(u)"
          >
            {{ u.plateVerified ? 'Remove verification' : 'Verify plate' }}
          </button>

          <button
            v-if="u.status !== 'deactivated'"
            type="button"
            class="btn-danger"
            :disabled="u.id === auth.user?.id"
            @click="openStatus(u, 'deactivate')"
          >
            Deactivate
          </button>

          <button
            v-else
            type="button"
            class="btn-reactivate"
            @click="openStatus(u, 'reactivate')"
          >
            Reactivate
          </button>

        </div>

      </article>

    </section>

    <!-- CONFIRMATION DIALOG -->

    <ReasonDialog
      ref="dialog"
      :title="dialogTitle"
      :intro="dialogIntro"
      :reasons="dialogReasons"
      :confirm-label="mode === 'deactivate' ? 'Deactivate account' : 'Reactivate account'"
      :tone="mode === 'deactivate' ? 'danger' : 'primary'"
      :busy="dialogBusy"
      :error="dialogError"
      @confirm="confirmStatus"
    />

  </main>
</template>

<style scoped>

/* MAIN PAGE */

.users-page {
  width: 100%;
  max-width: 1500px;
  margin: 0 auto;
  padding: 26px 25px 45px;
  box-sizing: border-box;
  color: #25392d;
}

/* MAIN OVERVIEW CARD */

.overview-panel {
  width: 100%;
  padding: 34px;
  margin-bottom: 30px;
  box-sizing: border-box;
  background: #fff;
  border: 1px solid #edf0ec;
  border-radius: 22px;
  box-shadow: 0 8px 25px rgba(30, 60, 40, .045);
  transition: box-shadow .25s ease;
}

.overview-panel:hover {
  box-shadow: 0 12px 30px rgba(30, 60, 40, .065);
}

/* PAGE HEADER */

.page-header {
  margin-bottom: 30px;
}

.eyebrow {
  color: #39815a;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 1.5px;
}

.page-header h1 {
  margin: 9px 0;
  color: #20352a;
  font-size: clamp(25px, 3vw, 34px);
  font-weight: 800;
}

.page-header p {
  max-width: 750px;
  margin: 0;
  color: #77847b;
  font-size: 14px;
  line-height: 1.8;
}

/* SUMMARY GRID */

.summary-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 22px;
  margin: 0;
}

.summary-card {
  min-height: 120px;
  display: flex;
  align-items: center;
  min-width: 0;
  padding: 26px 30px;
  border: 1px solid transparent;
  border-radius: 17px;
  box-sizing: border-box;
  transition: box-shadow .25s ease, transform .25s ease;
}

.summary-card.active {
  background: #e5f3e9;
  color: #17613d;
}

.summary-card.suspended {
  background: #fff3d8;
  color: #946b16;
}

.summary-card.deactivated {
  background: #fbe9e7;
  color: #a44941;
}

.summary-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 8px 24px rgba(30, 60, 40, .09);
}

.summary-info {
  display: grid;
  gap: 8px;
}

.summary-info strong {
  font-size: 31px;
  font-weight: 800;
}

.summary-info span {
  font-size: 13px;
  font-weight: 700;
}

/* FILTER PANEL */

.filter-panel {
  width: 100%;
  padding: 28px;
  margin-bottom: 28px;
  border: 1px solid #edf0ec;
  border-radius: 19px;
  background: white;
  box-shadow: 0 5px 20px rgba(30, 60, 40, .035);
  box-sizing: border-box;
}

.filter-panel h2 {
  margin: 0 0 22px;
  color: #25392d;
  font-size: 18px;
}

.filter-grid {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr 1fr;
  gap: 19px;
}

.filter-grid > div {
  min-width: 0;
}

.filter-grid label {
  display: block;
  margin-bottom: 10px;
  color: #35443a;
  font-size: 12px;
  font-weight: 700;
}

.filter-grid input,
.filter-grid select {
  width: 100%;
  height: 50px;
  padding: 0 15px;
  border: 1px solid #dce4dc;
  border-radius: 12px;
  background: white;
  color: #25392d;
  font: inherit;
  font-size: 13px;
  outline: none;
  box-sizing: border-box;
  transition: border-color .2s, box-shadow .2s;
}

.filter-grid input:focus,
.filter-grid select:focus {
  border-color: #17613d;
  box-shadow: 0 0 0 3px rgba(23, 97, 61, .09);
}

/* RESULTS */

.results-header {
  display: flex;
  justify-content: space-between;
  margin: 27px 0 20px;
  color: #65766a;
  font-size: 13px;
  font-weight: 600;
}

/* USER GRID */

.users-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-items: start;
  gap: 25px;
}

/* USER CARDS */

.user-card {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  min-width: 0;
  min-height: 255px;
  padding: 26px 24px 27px;
  margin: 0;
  box-sizing: border-box;
  overflow: hidden;
  background: #fff;
  border: 1px solid #edf0ec;
  border-bottom: 2px solid #17613d;
  border-radius: 19px;
  box-shadow: 0 7px 22px rgba(30, 60, 40, .055);
  transition: box-shadow .25s ease, border-color .25s ease;
}

/* STATUS BOTTOM COLORS */

.user-card.card-active {
  border-bottom-color: #17613d;
  border-radius: 19px;
}

.user-card.card-suspended {
  border-bottom-color: #e5ad28;
  border-radius: 19px;
}

.user-card.card-deactivated {
  border-bottom-color: #bd423b;
  border-radius: 19px;
}

/* CARD HOVER GLOW */

.user-card:hover {
  transform: none;
}

.user-card.card-active:hover {
  border-color: #c3dfcc;
  border-bottom-color: #17613d;
  box-shadow:
    0 0 0 2px rgba(23, 97, 61, .05),
    0 12px 30px rgba(23, 97, 61, .13);
}

.user-card.card-suspended:hover {
  border-color: #f0dda9;
  border-bottom-color: #e5ad28;
  box-shadow:
    0 0 0 2px rgba(229, 173, 40, .05),
    0 12px 30px rgba(229, 173, 40, .13);
}

.user-card.card-deactivated:hover {
  border-color: #edc8c4;
  border-bottom-color: #bd423b;
  box-shadow:
    0 0 0 2px rgba(189, 66, 59, .05),
    0 12px 30px rgba(189, 66, 59, .12);
}

/* USER HEADER */

.user-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 13px;
  min-width: 0;
}

.user-identity {
  display: flex;
  align-items: center;
  gap: 15px;
  min-width: 0;
}

.user-avatar {
  width: 53px;
  height: 53px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 50%;
  font-size: 15px;
  font-weight: 800;
}

.avatar-active {
  background: #dff1e4;
  color: #17613d;
}

.avatar-suspended {
  background: #fff0c9;
  color: #946b16;
}

.avatar-deactivated {
  background: #fbe1df;
  color: #a44941;
}

.user-info {
  display: grid;
  gap: 7px;
  min-width: 0;
}

.user-info strong {
  color: #24372b;
  font-size: 14px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.user-info > span {
  color: #7b877e;
  font-size: 12px;
  overflow-wrap: anywhere;
}

.you-label {
  color: #879389;
  font-size: 11px;
  font-weight: 400;
}

/* STATUS BADGES */

.status-badge {
  flex-shrink: 0;
  padding: 7px 12px;
  border-radius: 20px;
  font-size: 10px;
  font-weight: 800;
  text-transform: capitalize;
}

.badge-active {
  background: #d9efe1;
  color: #17613d;
}

.badge-suspended {
  background: #fff0c9;
  color: #946b16;
}

.badge-deactivated {
  background: #fbe1df;
  color: #a44941;
}

/* ACCOUNT DETAILS */

.user-details {
  display: grid;
  gap: 17px;
  margin: 24px 0;
  padding: 20px 0;
  border-top: 1px solid #edf0ec;
  border-bottom: 1px solid #edf0ec;
}

.detail-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  font-size: 13px;
}

.detail-row span {
  color: #738078;
}

.detail-row strong {
  color: #26382d;
  font-size: 13px;
  text-transform: capitalize;
}

/* DRIVER PLATE */

.plate-box {
  margin-bottom: 18px;
  padding: 15px 16px;
  border-radius: 12px;
  background: #f1f5f1;
}

.plate-box div {
  display: grid;
  gap: 7px;
}

.plate-box small {
  color: #78867b;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: .8px;
}

.plate-box strong {
  font-size: 13px;
  color: #25392d;
}

.plate-box span {
  font-size: 11px;
  font-weight: 700;
}

.verified {
  color: #17613d;
}

.unverified {
  color: #a44941;
}

/* ACTION BUTTONS */

.card-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 11px;
  margin-top: auto;
  padding-top: 7px;
}

.card-actions button {
  min-height: 45px;
  padding: 0 17px;
  border-radius: 30px;
  background: white;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: background .2s, border-color .2s;
}

.btn-outline {
  flex: 1;
  border: 1px solid #b6cfc0;
  color: #17613d;
}

.btn-outline:hover {
  background: #edf6ef;
}

.btn-danger {
  flex: 1;
  border: 1px solid #e6b9b6;
  color: #b52f2a;
}

.btn-danger:hover:not(:disabled) {
  background: #fff0ef;
}

.btn-danger:disabled {
  opacity: .45;
  cursor: not-allowed;
}

.btn-reactivate {
  flex: 1;
  border: 1px solid #b6cfc0;
  color: #17613d;
}

.btn-reactivate:hover {
  background: #edf6ef;
}

/* MESSAGES */

.success-banner,
.error-banner {
  padding: 14px 17px;
  margin: 17px 0;
  border-radius: 11px;
  font-size: 13px;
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

/* EMPTY STATE */

.empty-state {
  padding: 45px 20px;
  border: 1px dashed #dce5dc;
  border-radius: 15px;
  background: white;
  color: #77847b;
  text-align: center;
  font-size: 13px;
}

.empty-state strong {
  color: #25392d;
  font-size: 16px;
}

.empty-state p {
  margin-bottom: 0;
}

/* TABLET */

@media (max-width: 1150px) {
  .users-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 22px;
  }

  .filter-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

/* MOBILE */

@media (max-width: 750px) {

  .overview-panel {
    padding: 25px;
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
    margin: 0 -2px;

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
    min-height: 100px;
    padding: 20px 23px;
    border-radius: 15px;
    scroll-snap-align: start;
  }

  .summary-card:hover {
    transform: none;
  }

  .summary-info strong {
    font-size: 27px;
  }
}

@media (max-width: 650px) {

  .users-page {
    padding: 12px 13px 35px;
  }

  .overview-panel {
    padding: 20px;
    border-radius: 17px;
    margin-bottom: 23px;
  }

  .page-header {
    margin-bottom: 22px;
  }

  .page-header h1 {
    font-size: 27px;
  }

  .page-header p {
    font-size: 13px;
    line-height: 1.7;
  }

  .filter-panel {
    padding: 19px;
    border-radius: 16px;
  }

  .filter-grid {
    grid-template-columns: 1fr;
    gap: 14px;
  }

  .users-grid {
    grid-template-columns: 1fr;
    gap: 18px;
  }

  .user-card {
    min-height: 235px;
    padding: 23px 19px 27px;
    border-radius: 17px;
  }

  .user-card-header {
    gap: 9px;
  }

  .user-identity {
    gap: 11px;
  }

  .user-avatar {
    width: 45px;
    height: 45px;
  }

  .status-badge {
    padding: 6px 9px;
    font-size: 9px;
  }

  .card-actions {
    gap: 8px;
  }

  .card-actions button {
    min-height: 42px;
    padding: 0 12px;
  }

  .user-card:hover {
    transform: none;
  }
}

/* SMALL MOBILE */

@media (max-width: 380px) {
  .users-page {
    padding-left: 11px;
    padding-right: 11px;
  }

  .overview-panel {
    padding: 17px;
  }

  .summary-grid {
    grid-auto-columns: 88%;
  }

  .user-card {
    padding: 20px 16px 23px;
  }
}

/* TOUCH DEVICES */

@media (hover: none) {
  .user-card:hover,
  .summary-card:hover {
    transform: none;
  }
}

/* ACCESSIBILITY */

.users-page button:focus-visible {
  outline: 3px solid rgba(23, 97, 61, .25);
  outline-offset: 3px;
}

@media (prefers-reduced-motion: reduce) {
  .overview-panel,
  .summary-card,
  .user-card,
  .card-actions button {
    transition: none;
  }
}
</style>
