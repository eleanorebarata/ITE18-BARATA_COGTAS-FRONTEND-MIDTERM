
<script setup lang="ts">
import type { FareRule, Place } from '~/types/api'
import { useAdminService } from '~/services/admin'

definePageMeta({ middleware: ['auth', 'role'], role: 'admin' })

const route = useRoute()
const service = useAdminService()

const { data: places, refresh: refreshPlaces, pending } =
  await useAsyncData('admin-places', () => service.places(), { server: false })

const { data: rulesData, refresh: refreshRules } =
  await useAsyncData('admin-rules', () => service.fareRules(), { server: false })

const tab = ref<'locations' | 'map' | 'fares'>(
  route.query.tab === 'fares' ? 'fares' : 'locations'
)

const tabLabels = {
  locations: 'Locations',
  map: 'Map',
  fares: 'Fare rules'
} as const

const rules = ref<FareRule[]>([])
watch(rulesData, v => {
  if (v) rules.value = v.map(r => ({ ...r }))
}, { immediate: true })

const activeOnly = computed(() =>
  (places.value ?? []).filter(p => p.active !== false)
)

const showForm = ref(false)
const editingId = ref<string | null>(null)
const form = reactive({ name: '', lat: '', lng: '' })
const errors = reactive<Record<string, string>>({})
const banner = ref('')
const message = ref('')
const rulesBanner = ref('')
const rulesMessage = ref('')
const busy = ref(false)

function resetForm() {
  editingId.value = null
  showForm.value = false
  Object.assign(form, { name: '', lat: '', lng: '' })
  Object.keys(errors).forEach(k => delete errors[k])
}

function startEdit(p: Place) {
  editingId.value = p.id
  showForm.value = true
  Object.assign(form, {
    name: p.name,
    lat: String(p.lat),
    lng: String(p.lng)
  })
  banner.value = ''
  message.value = ''
  Object.keys(errors).forEach(k => delete errors[k])
}

async function submitPlace() {
  banner.value = ''
  message.value = ''
  Object.keys(errors).forEach(k => delete errors[k])

  const body = {
    name: form.name.trim(),
    lat: Number(form.lat),
    lng: Number(form.lng)
  }

  if (!body.name) errors.name = 'Enter a location name.'
  if (!form.lat.trim() || !Number.isFinite(body.lat) || Math.abs(body.lat) > 90)
    errors.lat = 'Enter a valid latitude.'
  if (!form.lng.trim() || !Number.isFinite(body.lng) || Math.abs(body.lng) > 180)
    errors.lng = 'Enter a valid longitude.'

  if (Object.keys(errors).length) return

  busy.value = true
  try {
    if (editingId.value) {
      await service.updatePlace(editingId.value, body)
      message.value = 'Pickup point updated.'
    } else {
      await service.addPlace(body)
      message.value = 'Pickup point added.'
    }
    resetForm()
    await refreshPlaces()
  } catch (e) {
    const err = toApiError(e)
    if (err.fields) Object.assign(errors, err.fields)
    banner.value = err.message
  } finally {
    busy.value = false
  }
}

async function toggle(p: Place) {
  busy.value = true
  banner.value = ''
  message.value = ''

  try {
    await service.updatePlace(p.id, { active: p.active === false })
    message.value = p.active === false
      ? 'Pickup point reactivated.'
      : 'Pickup point deactivated.'
    await refreshPlaces()
  } catch (e) {
    banner.value = toApiError(e).message
  } finally {
    busy.value = false
  }
}

async function saveRules() {
  busy.value = true
  rulesBanner.value = ''
  rulesMessage.value = ''

  try {
    await service.saveFareRules(rules.value)
    rulesMessage.value = 'Fare rules saved. They apply to new bookings only.'
    await refreshRules()
  } catch (e) {
    rulesBanner.value = toApiError(e).message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <main class="page">
    <p class="eyebrow">Transport management</p>
    <h1>Routes and Fares</h1>
    <p class="meta">Manage campus pickup points and transport fare rules.</p>

    <div class="segmented">
      <button v-for="(label, key) in tabLabels" :key="key"
              type="button" :aria-pressed="tab === key"
              :class="{ 'is-active': tab === key }"
              @click="tab = key">
        {{ label }}
      </button>
    </div>

    <section v-if="tab === 'locations'">
      <div class="section-heading">
        <h2>Pickup locations</h2>
        <button v-if="!showForm" type="button" class="btn-primary"
                :disabled="busy" @click="showForm = true">
          + Add location
        </button>
      </div>

      <p v-if="banner" class="error" role="alert">{{ banner }}</p>
      <p v-if="message" class="notice" role="status">{{ message }}</p>

      <form v-if="showForm" class="card" novalidate @submit.prevent="submitPlace">
        <h3>{{ editingId ? 'Edit pickup point' : 'Add pickup point' }}</h3>

        <div class="field">
          <label for="pname">Location name</label>
          <input id="pname" v-model="form.name" class="search"
                 :aria-invalid="!!errors.name" />
          <small v-if="errors.name" class="error">{{ errors.name }}</small>
        </div>

        <div class="form-grid">
          <div class="field">
            <label for="plat">Latitude</label>
            <input id="plat" v-model="form.lat" class="search"
                   inputmode="decimal" placeholder="8.9552"
                   :aria-invalid="!!errors.lat" />
            <small v-if="errors.lat" class="error">{{ errors.lat }}</small>
          </div>

          <div class="field">
            <label for="plng">Longitude</label>
            <input id="plng" v-model="form.lng" class="search"
                   inputmode="decimal" placeholder="125.5975"
                   :aria-invalid="!!errors.lng" />
            <small v-if="errors.lng" class="error">{{ errors.lng }}</small>
          </div>
        </div>

        <div class="card-actions">
          <button type="submit" class="btn-primary" :disabled="busy">
            {{ editingId ? 'Save changes' : 'Add location' }}
          </button>
          <button type="button" :disabled="busy" @click="resetForm">
            Cancel
          </button>
        </div>
      </form>

      <p v-if="pending" role="status">Loading locations...</p>
      <p v-else-if="!places?.length" class="empty">No locations available.</p>

      <div v-else class="location-grid">
        <article v-for="p in places" :key="p.id" class="card location-card">
          <div class="section-heading">
            <strong>{{ p.name }}</strong>
            <span class="tag" :class="{ 'st-deactivated': p.active === false }">
              {{ p.active === false ? 'Deactivated' : 'Active' }}
            </span>
          </div>

          <p class="meta">{{ p.description ?? 'Campus pickup point' }}</p>
          <div class="box">
            <span class="k">Coordinates</span>
            <span class="v">{{ p.lat }}, {{ p.lng }}</span>
          </div>

          <div class="card-actions">
            <button type="button" :disabled="busy" @click="startEdit(p)">
              Edit
            </button>
            <button type="button" :disabled="busy"
                    :class="{ 'btn-danger': p.active !== false }"
                    @click="toggle(p)">
              {{ p.active === false ? 'Reactivate' : 'Deactivate' }}
            </button>
          </div>
        </article>
      </div>
    </section>

    <section v-else-if="tab === 'map'" class="card">
      <h2>Routes and location markers</h2>
      <p class="meta">Active pickup points only. Tap a marker to see its name.</p>

      <ClientOnly>
        <BookingMapPicker :places="activeOnly"
                          :pickup-id="null"
                          :destination-id="null"
                          @select="() => {}" />
        <template #fallback><p>Loading map...</p></template>
      </ClientOnly>
    </section>

    <section v-else>
      <h2>Transport fare rules</h2>
      <p class="meta">
        Fare is calculated using the starting fare and distance.
        The range is added to determine the highest fare.
      </p>

      <p v-if="rulesBanner" class="error" role="alert">{{ rulesBanner }}</p>
      <p v-if="rulesMessage" class="notice" role="status">{{ rulesMessage }}</p>

      <form @submit.prevent="saveRules">
        <div class="location-grid">
          <fieldset v-for="r in rules" :key="r.transport" class="card">
            <legend>{{ r.transport }}</legend>

            <div class="field">
              <label :for="`base-${r.transport}`">Starting fare (₱)</label>
              <input :id="`base-${r.transport}`" v-model.number="r.baseFare"
                     type="number" min="0" step="0.01" required class="search" />
            </div>

            <div class="field">
              <label :for="`km-${r.transport}`">Added per km (₱)</label>
              <input :id="`km-${r.transport}`" v-model.number="r.perKm"
                     type="number" min="0" step="0.01" required class="search" />
            </div>

            <div class="field">
              <label :for="`range-${r.transport}`">Fare range (₱)</label>
              <input :id="`range-${r.transport}`" v-model.number="r.range"
                     type="number" min="0" step="0.01" required class="search" />
            </div>
          </fieldset>
        </div>

        <button type="submit" class="btn-primary btn-block"
                :disabled="busy || !rules.length">
          {{ busy ? 'Saving...' : 'Save fare rules' }}
        </button>
      </form>
    </section>
  </main>
</template>

<style scoped>
.section-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 12px;
}

.section-heading h2 { margin: 0; }

.location-grid, .form-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
  gap: 16px;
  margin-bottom: 16px;
}

.location-card, fieldset {
  margin: 0;
  min-width: 0;
}

.field { margin-bottom: 12px; }

legend {
  color: #1b6b3a;
  font-weight: 700;
  padding: 0 8px;
}

.notice, .error[role="alert"] {
  padding: 12px;
  border-radius: 8px;
}

.notice {
  background: #e6f2ea;
  color: #1b6b3a;
}

.error { color: #8a1c1c; }
.error[role="alert"] { background: #f8e6e6; }
.card-actions { flex-wrap: wrap; }
.segmented { margin-bottom: 20px; }

@media (max-width: 600px) {
  .location-grid, .form-grid { grid-template-columns: 1fr; }
}
</style>
