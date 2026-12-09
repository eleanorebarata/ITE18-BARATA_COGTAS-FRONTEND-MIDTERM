
<script setup lang="ts">
import type { AdminCancellation } from '~/types/api'
import { useAdminService } from '~/services/admin'

definePageMeta({ middleware: ['auth', 'role'], role: 'admin' })

const service = useAdminService()
const items = ref<AdminCancellation[]>([])
const loading = ref(true)
const loadError = ref('')
const banner = ref('')
const filter = ref('all')

async function load() {
  loading.value = true
  try {
    items.value = await service.cancellations()
    loadError.value = ''
  } catch (e) {
    loadError.value = toApiError(e).message
  } finally {
    loading.value = false
  }
}

onMounted(load)

const shown = computed(() => items.value.filter(c => {
  if (filter.value === 'counted') return c.strikeCounted
  if (filter.value === 'removed') return !c.strikeCounted && c.strikeRemoved
  if (filter.value === 'none') return !c.strikeCounted && !c.strikeRemoved
  return true
}))

const dialog = ref<any>(null)
const target = ref<AdminCancellation | null>(null)
const dialogError = ref('')
const dialogBusy = ref(false)

function openDialog(c: AdminCancellation) {
  target.value = c
  dialogError.value = ''
  dialog.value?.open()
}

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

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-PH', {
    dateStyle: 'medium',
    timeStyle: 'short'
  })

const state = (c: AdminCancellation) =>
  c.strikeCounted ? 'Warning counted'
    : c.strikeRemoved ? 'Warning removed' : 'No warning'
</script>

<template>
  <main class="page">
    <p class="eyebrow">Policy review</p>
    <h1>Cancellation Management</h1>
    <p class="lead">
      Review rides cancelled after driver acceptance.
      Remove warnings when the cancellation reason was valid.
    </p>

    <section class="card">
      <div class="section-heading">
        <h2>Filter cancellations</h2>
        <button type="button" :disabled="loading || dialogBusy"
                @click="load">Refresh</button>
      </div>

      <label for="warning-filter">Warning status</label>
      <select id="warning-filter" v-model="filter" class="search">
        <option value="all">All cancellations</option>
        <option value="counted">Warning counted</option>
        <option value="removed">Warning removed</option>
        <option value="none">No warning</option>
      </select>
    </section>

    <p v-if="banner" class="notice" role="status">{{ banner }}</p>
    <p v-if="loading" role="status">Loading cancellations...</p>
    <p v-else-if="loadError" class="error" role="alert">{{ loadError }}</p>
    <p v-else-if="!shown.length" class="empty">
      No cancellations to review.
    </p>

    <template v-else>
      <div class="section-heading">
        <h2>Cancellation records</h2>
        <span class="meta">{{ shown.length }} record(s)</span>
      </div>

      <div class="cancellation-grid">
        <article v-for="c in shown" :key="c.id" class="card cancellation-card">
          <div class="section-heading">
            <strong>{{ c.passengerName }}</strong>
            <span class="tag" :class="{
              'warning': c.strikeCounted,
              'removed': !c.strikeCounted && c.strikeRemoved
            }">
              {{ state(c) }}
            </span>
          </div>

          <h3>{{ c.route }}</h3>
          <p class="meta">{{ when(c.pickupAt) }}</p>

          <div class="box">
            <span class="k">Cancellation reason</span>
            <span class="v">{{ c.reason }}</span>
            <small v-if="c.note" class="meta">{{ c.note }}</small>
          </div>

          <div v-if="c.strikeCounted" class="card-actions">
            <button type="button" class="btn-primary"
                    :disabled="dialogBusy" @click="openDialog(c)">
              Remove warning
            </button>
          </div>
        </article>
      </div>
    </template>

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
.section-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 12px;
}

.section-heading h2 {
  margin: 0;
  font-size: 18px;
}

.cancellation-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
  gap: 16px;
}

.cancellation-card {
  margin: 0;
  min-width: 0;
  overflow-wrap: anywhere;
}

.cancellation-card h3 {
  margin: 8px 0 4px;
  font-size: 16px;
}

.warning {
  background: #f8e6e6;
  color: #8a1c1c;
}

.removed, .notice {
  background: #e6f2ea;
  color: #1b6b3a;
}

.notice {
  padding: 12px;
  border-radius: 8px;
}

.error { color: #8a1c1c; }
</style>
