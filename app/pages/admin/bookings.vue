
<script setup lang="ts">
import type { Booking } from '~/types/api'
import { useAdminService } from '~/services/admin'

definePageMeta({ middleware: ['auth', 'role'], role: 'admin' })

const service = useAdminService()
const bookings = ref<Booking[]>([])
const loading = ref(true)
const loadError = ref('')
const status = ref('')

const statuses = [
  'Pending', 'Accepted', 'Declined', 'Completed', 'Cancelled'
]

async function load() {
  loading.value = true
  try {
    bookings.value = await service.bookings(
      status.value ? { status: status.value } : {}
    )
    loadError.value = ''
  } catch (e) {
    loadError.value = toApiError(e).message
  } finally {
    loading.value = false
  }
}

onMounted(load)
watch(status, load)

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-PH', {
    dateStyle: 'medium',
    timeStyle: 'short'
  })
</script>

<template>
  <main class="page">
    <p class="eyebrow">Operations</p>
    <h1>Booking Management</h1>
    <p class="meta">
      Monitor passenger bookings and scheduled campus rides.
    </p>

    <section class="card">
      <div class="section-heading">
        <h2>Filter bookings</h2>
        <button type="button" :disabled="loading" @click="load">
          Refresh
        </button>
      </div>

      <label for="b-status">Booking status</label>
      <select id="b-status" v-model="status" class="search">
        <option value="">All bookings</option>
        <option v-for="s in statuses" :key="s" :value="s">
          {{ s }}
        </option>
      </select>
    </section>

    <p v-if="loading" role="status">Loading bookings...</p>

    <p v-else-if="loadError" class="error" role="alert">
      {{ loadError }}
    </p>

    <p v-else-if="!bookings.length" class="empty">
      No bookings match this filter.
    </p>

    <template v-else>
      <div class="section-heading">
        <h2>Booking list</h2>
        <span class="meta">{{ bookings.length }} booking(s)</span>
      </div>

      <div class="booking-grid">
        <article v-for="b in bookings" :key="b.id" class="card booking-card">
          <div class="section-heading">
            <strong class="transport">{{ b.transport }}</strong>
            <StatusBadge :status="b.status" />
          </div>

          <div class="route">
            <div class="route-point">
              <span class="dot pickup"></span>
              <div>
                <small>Pickup location</small>
                <strong>{{ b.pickup }}</strong>
              </div>
            </div>

            <div class="route-point">
              <span class="dot destination"></span>
              <div>
                <small>Destination</small>
                <strong>{{ b.destination }}</strong>
              </div>
            </div>
          </div>

          <p class="meta">
            {{ when(b.pickupAt) }} · {{ b.passengers }} passenger(s)
          </p>

          <div v-if="b.driver" class="box">
            <span class="k">Assigned driver</span>
            <span class="v">
              {{ b.driver.name }} · {{ b.driver.plateNumber }}
            </span>
          </div>

          <p v-else class="meta">No driver assigned</p>
        </article>
      </div>
    </template>
  </main>
</template>

<style scoped>
.section-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.section-heading h2 {
  margin: 0;
  font-size: 18px;
}

.booking-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
  gap: 16px;
}

.booking-card {
  margin: 0;
  min-width: 0;
}

.transport {
  color: #1b6b3a;
}

.route {
  display: grid;
  gap: 16px;
  padding: 16px;
  margin-bottom: 12px;
  background: #f7f8f6;
  border-radius: 8px;
}

.route-point {
  display: flex;
  align-items: center;
  gap: 12px;
}

.route-point small,
.route-point strong {
  display: block;
  overflow-wrap: anywhere;
}

.route-point small {
  color: #4b5563;
  font-size: 12px;
}

.dot {
  width: 12px;
  height: 12px;
  flex-shrink: 0;
  border-radius: 50%;
}

.pickup { background: #1b6b3a; }
.destination { background: #8a1c1c; }
.error { color: #8a1c1c; }

@media (max-width: 600px) {
  .booking-grid { grid-template-columns: 1fr; }
}
</style>
