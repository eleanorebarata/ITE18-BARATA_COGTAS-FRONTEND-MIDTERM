
<script setup lang="ts">
import type { AdminReport } from '~/types/api'
import { useAdminService } from '~/services/admin'

definePageMeta({ middleware: ['auth', 'role'], role: 'admin' })

const service = useAdminService()
const reports = ref<AdminReport[]>([])
const loading = ref(true)
const loadError = ref('')
const banner = ref('')
const status = ref('Open')
const busyId = ref('')

async function load() {
  loading.value = true
  try {
    reports.value = await service.reports(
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

async function underReview(r: AdminReport) {
  busyId.value = r.id
  banner.value = ''

  try {
    await service.updateReport(r.id, { status: 'Under review' })
    banner.value = 'Report marked as under review.'
    await load()
  } catch (e) {
    banner.value = toApiError(e).message
  } finally {
    busyId.value = ''
  }
}

async function toggleHidden(r: AdminReport) {
  if (!r.reviewId) return

  busyId.value = r.id
  banner.value = ''

  try {
    await service.hideReview(r.reviewId, !r.reviewHidden)
    banner.value = r.reviewHidden
      ? 'Review is visible again.'
      : 'Review hidden from passengers.'

    await load()
  } catch (e) {
    banner.value = toApiError(e).message
  } finally {
    busyId.value = ''
  }
}

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-PH', {
    dateStyle: 'medium',
    timeStyle: 'short'
  })
</script>

<template>
  <main class="page">
    <p class="eyebrow">Safety and moderation</p>
    <h1>Reports Management</h1>
    <p class="meta">Review complaints and manage reported incidents.</p>

    <section class="card">
      <div class="section-heading">
        <h2>Filter reports</h2>
        <button type="button"
                :disabled="loading || !!busyId || dialogBusy"
                @click="load">
          Refresh
        </button>
      </div>

      <label for="r-status">Report status</label>
      <select id="r-status" v-model="status" class="search">
        <option value="">All reports</option>
        <option>Open</option>
        <option>Under review</option>
        <option>Resolved</option>
        <option>Dismissed</option>
      </select>
    </section>

    <p v-if="banner" class="notice" role="status">{{ banner }}</p>
    <p v-if="loading" role="status">Loading reports...</p>
    <p v-else-if="loadError" class="error" role="alert">{{ loadError }}</p>
    <p v-else-if="!reports.length" class="empty">
      No reports with this status.
    </p>

    <template v-else>
      <div class="section-heading">
        <h2>Report list</h2>
        <span class="meta">{{ reports.length }} report(s)</span>
      </div>

      <div class="reports-grid">
        <article v-for="r in reports" :key="r.id" class="card report-card">
          <div class="section-heading">
            <span class="tag" :class="r.status.toLowerCase().replace(' ', '-')">
              {{ r.status }}
            </span>
            <span class="meta">{{ when(r.createdAt) }}</span>
          </div>

          <h3>{{ r.categoryLabel }}</h3>

          <p class="meta">
            From {{ r.reporterName }} ({{ r.reporterRole }}) about
            {{ r.targetType === 'review'
              ? `a review of ${r.targetName}`
              : `${r.targetName} (${r.targetType})` }}
          </p>

          <div class="description">
            <strong>Report description</strong>
            <p>{{ r.description }}</p>
          </div>

          <div v-if="r.adminNote" class="box">
            <span class="k">Administrator note</span>
            <span class="v">{{ r.adminNote }}</span>
          </div>

          <div class="card-actions">
            <button v-if="r.status === 'Open'" type="button"
                    :disabled="!!busyId || dialogBusy"
                    @click="underReview(r)">
              Mark under review
            </button>

            <template v-if="r.status === 'Open' || r.status === 'Under review'">
              <button type="button" class="btn-primary"
                      :disabled="!!busyId || dialogBusy"
                      @click="openDialog(r, 'Resolved')">
                Resolve
              </button>

              <button type="button"
                      :disabled="!!busyId || dialogBusy"
                      @click="openDialog(r, 'Dismissed')">
                Dismiss
              </button>
            </template>

            <button v-if="r.reviewId" type="button"
                    :disabled="!!busyId || dialogBusy"
                    @click="toggleHidden(r)">
              {{ r.reviewHidden ? 'Show review again' : 'Hide review' }}
            </button>
          </div>
        </article>
      </div>
    </template>

    <ReasonDialog
      ref="dialog"
      :title="mode === 'Resolved' ? 'Resolve this report' : 'Dismiss this report'"
      intro="Your reason is saved with the report."
      :reasons="reasons"
      :confirm-label="mode === 'Resolved' ? 'Resolve report' : 'Dismiss report'"
      :tone="mode === 'Resolved' ? 'primary' : 'danger'"
      :busy="dialogBusy"
      :error="dialogError"
      @confirm="confirm"
    />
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

.reports-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
  gap: 16px;
}

.report-card {
  margin: 0;
  min-width: 0;
  overflow-wrap: anywhere;
}

.report-card h3 {
  margin: 12px 0 6px;
}

.description {
  background: #f7f8f6;
  padding: 12px;
  border-radius: 8px;
  margin: 12px 0;
}

.description p { margin: 6px 0 0; }

.open, .under-review {
  background: #fdf3cc;
  color: #795d00;
}

.resolved {
  background: #e6f2ea;
  color: #1b6b3a;
}

.dismissed {
  background: #f8e6e6;
  color: #8a1c1c;
}

.notice {
  background: #e6f2ea;
  padding: 12px;
  border-radius: 8px;
}

.error { color: #8a1c1c; }
.card-actions { flex-wrap: wrap; }

@media (max-width: 600px) {
  .reports-grid { grid-template-columns: 1fr; }
}
</style>
