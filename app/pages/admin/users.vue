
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
const busyId = ref('')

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

onBeforeUnmount(() => clearTimeout(timer))

const shown = computed(() =>
  filters.plate === 'unverified'
    ? users.value.filter(u => u.role === 'driver' && !u.plateVerified)
    : users.value
)

function resetFilters() {
  filters.role = ''
  filters.status = ''
  filters.q = ''
  filters.plate = ''
}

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
    ? 'This user cannot log in. Their booking history will be kept.'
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
  busyId.value = u.id
  banner.value = ''

  try {
    const updated = await service.verifyPlate(u.id, !u.plateVerified)
    banner.value = `${updated.name}'s plate is now ${updated.plateVerified ? 'verified' : 'not verified'}.`
    await load()
  } catch (e) {
    banner.value = toApiError(e).message
  } finally {
    busyId.value = ''
  }
}
</script>

<template>
  <main class="page">
    <p class="eyebrow">Account management</p>
    <h1>Users and Drivers</h1>
    <p class="lead">Manage accounts, verify driver plates, and monitor account status.</p>

    <section class="card">
      <div class="section-heading">
        <h2>Search and filter</h2>
        <button type="button" @click="resetFilters">Reset</button>
      </div>

      <label for="q">Search</label>
      <input id="q" v-model="filters.q" type="search"
             class="search" placeholder="Search name, email, or plate" />

      <div class="filter-grid">
        <div>
          <label for="f-role">Role</label>
          <select id="f-role" v-model="filters.role" class="search">
            <option value="">All roles</option>
            <option value="passenger">Passengers</option>
            <option value="driver">Drivers</option>
            <option value="admin">Admins</option>
          </select>
        </div>

        <div>
          <label for="f-status">Status</label>
          <select id="f-status" v-model="filters.status" class="search">
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="deactivated">Deactivated</option>
          </select>
        </div>

        <div>
          <label for="f-plate">Plate verification</label>
          <select id="f-plate" v-model="filters.plate" class="search">
            <option value="">All accounts</option>
            <option value="unverified">Not verified</option>
          </select>
        </div>
      </div>
    </section>

    <p v-if="banner" class="notice" role="status">{{ banner }}</p>

    <div class="section-heading">
      <h2>Account list</h2>
      <button type="button" :disabled="loading || !!busyId || dialogBusy"
              @click="load">Refresh</button>
    </div>

    <p v-if="loading" role="status">Loading accounts...</p>
    <p v-else-if="loadError" class="error" role="alert">{{ loadError }}</p>
    <p v-else-if="!shown.length" class="empty">No matching accounts found.</p>

    <template v-else>
      <p class="meta">{{ shown.length }} account(s) found</p>

      <div class="users-grid">
        <article v-for="u in shown" :key="u.id" class="card user-card">
          <div class="user-header">
            <div class="avatar">{{ u.name.charAt(0).toUpperCase() }}</div>

            <div class="user-info">
              <strong>{{ u.name }}</strong>
              <span v-if="u.id === auth.user?.id" class="meta"> (you)</span>
              <p class="meta">{{ u.email }}</p>
              <p class="meta capitalize">{{ u.role }}</p>
            </div>

            <span class="tag capitalize" :class="`st-${u.status}`">
              {{ u.status }}
            </span>
          </div>

          <p v-if="u.statusReason" class="meta">{{ u.statusReason }}</p>

          <div v-if="u.role === 'driver'" class="box">
            <span class="k">Plate number</span>
            <span class="v">{{ u.plateNumber || 'Not provided' }}</span>
            <span :class="u.plateVerified ? 'verified' : 'unverified'">
              {{ u.plateVerified ? 'Verified' : 'Not verified' }}
            </span>
          </div>

          <div class="card-actions">
            <button v-if="u.role === 'driver'" type="button"
                    :class="{ 'btn-primary': !u.plateVerified }"
                    :disabled="!!busyId || dialogBusy"
                    @click="togglePlate(u)">
              {{ busyId === u.id ? 'Processing...' : u.plateVerified ? 'Remove verification' : 'Verify plate' }}
            </button>

            <button v-if="u.status !== 'deactivated'" type="button"
                    class="btn-danger"
                    :disabled="u.id === auth.user?.id || !!busyId || dialogBusy"
                    @click="openStatus(u, 'deactivate')">
              Deactivate
            </button>

            <button v-else type="button" class="btn-primary"
                    :disabled="!!busyId || dialogBusy"
                    @click="openStatus(u, 'reactivate')">
              Reactivate
            </button>
          </div>
        </article>
      </div>
    </template>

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
.section-heading, .user-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.filter-grid, .users-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
  gap: 16px;
  margin-top: 12px;
}

.filter-grid {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.user-card {
  margin: 0;
  min-width: 0;
}

.avatar {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  border-radius: 50%;
  background: #e6f2ea;
  color: #1b6b3a;
  font-weight: 700;
}

.user-info {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}

.user-info p { margin: 4px 0; }
.capitalize { text-transform: capitalize; }
.verified { color: #1b6b3a; }
.unverified { color: #795d00; }
.error { color: #8a1c1c; }

.notice {
  padding: 12px;
  background: #e6f2ea;
  border-radius: 8px;
}

.card-actions {
  flex-wrap: wrap;
}

@media (max-width: 600px) {
  .filter-grid, .users-grid { grid-template-columns: 1fr; }
  .user-header { flex-wrap: wrap; }
}
</style>
