
<script setup lang="ts">
import type { AdminSummary } from '~/types/api'
import { useAdminService } from '~/services/admin'

definePageMeta({
  middleware: ['auth', 'role'],
  role: 'admin'
})

const auth = useAuthStore()
const service = useAdminService()
const summary = ref<AdminSummary | null>(null)
const loading = ref(true)
const loadError = ref('')

async function load() {
  loading.value = true
  loadError.value = ''

  try {
    summary.value = await service.summary()
  } catch (e) {
    loadError.value = toApiError(e).message
  } finally {
    loading.value = false
  }
}

onMounted(load)

const stats = computed(() => [
  { label: 'Active users', value: summary.value?.activeUsers, icon: 'users' },
  { label: 'Pending plates', value: summary.value?.pendingPlates, icon: 'tag' },
  { label: 'Pending bookings', value: summary.value?.bookings.Pending, icon: 'calendar' },
  { label: 'Completed rides', value: summary.value?.bookings.Completed, icon: 'grid' }
])

const links = [
  { to: '/admin/users', label: 'Users and drivers', icon: 'users', description: 'Manage accounts and verify plates.' },
  { to: '/admin/bookings', label: 'Bookings', icon: 'calendar', description: 'Monitor passenger bookings.' },
  { to: '/admin/reports', label: 'Reports', icon: 'flag', description: 'Review submitted reports.' },
  { to: '/admin/cancellations', label: 'Cancellations', icon: 'ban', description: 'Review cancelled rides.' },
  { to: '/admin/transport', label: 'Transport', icon: 'tag', description: 'Manage campus places and fares.' }
]
</script>

<template>
  <main class="page">
    <section class="welcome">
      <p>ADMINISTRATION PORTAL</p>
      <h1>Welcome, {{ auth.user?.name || 'Administrator' }}!</h1>
      <span>Manage and monitor CSU Main Campus Mobility.</span>
    </section>

    <div class="section-heading">
      <h2>Overview</h2>
      <button type="button" :disabled="loading" @click="load">
        Refresh
      </button>
    </div>

    <p v-if="loading" role="status">Loading dashboard...</p>
    <p v-else-if="loadError" role="alert" class="error">
      {{ loadError }}
    </p>

    <div v-else class="stats-grid">
      <div v-for="item in stats" :key="item.label" class="card stat">
        <AppIcon :name="item.icon" :size="24" />
        <div>
          <p class="meta">{{ item.label }}</p>
          <strong>{{ item.value ?? '—' }}</strong>
        </div>
      </div>
    </div>

    <h2>Quick actions</h2>

    <div class="actions-grid">
      <NuxtLink v-for="link in links" :key="link.to"
                :to="link.to" class="card action-card">
        <AppIcon :name="link.icon" :size="26" />
        <h3>{{ link.label }}</h3>
        <p class="meta">{{ link.description }}</p>
      </NuxtLink>
    </div>
  </main>
</template>

<style scoped>
.welcome {
  background: #1b6b3a;
  color: white;
  padding: 24px;
  border-radius: 12px;
  margin-bottom: 24px;
}

.welcome p {
  color: #f2b705;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 1px;
}

.welcome h1 {
  color: white;
  margin: 8px 0;
}

.section-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}

.stats-grid, .actions-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr));
  gap: 16px;
  margin-bottom: 24px;
}

.stat {
  display: flex;
  align-items: center;
  gap: 16px;
  margin: 0;
  color: #1b6b3a;
}

.stat strong {
  font-size: 28px;
  color: #1f2937;
}

.action-card {
  display: block;
  margin: 0;
  color: #1b6b3a;
  text-decoration: none;
}

.action-card h3 {
  margin: 12px 0 6px;
  color: #1f2937;
}

.action-card:hover {
  border-color: #1b6b3a;
  background: #e6f2ea;
}

.error {
  color: #8a1c1c;
}

@media (max-width: 600px) {
  .welcome { padding: 16px; }
  .stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .stat { flex-direction: column; align-items: flex-start; }
}
</style>
