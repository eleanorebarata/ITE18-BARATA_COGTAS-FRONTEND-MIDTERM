
<script setup lang="ts">
import type { FareRule, Place } from '~/types/api'
import { useAdminService } from '~/services/admin'

definePageMeta({ middleware: ['auth', 'role'], role: 'admin' })

const route = useRoute()
const service = useAdminService()

const {
  data: places,
  refresh: refreshPlaces,
  pending
} = await useAsyncData(
  'admin-places',
  () => service.places(),
  { server: false }
)

const {
  data: rulesData,
  refresh: refreshRules
} = await useAsyncData(
  'admin-rules',
  () => service.fareRules(),
  { server: false }
)

const tab = ref<'locations' | 'map' | 'fares'>(
  route.query.tab === 'fares' ? 'fares' : 'locations'
)

const tabLabels = {
  locations: 'Locations',
  map: 'Map',
  fares: 'Fare rules'
} as const

const rules = ref<FareRule[]>([])

watch(
  rulesData,
  value => {
    if (value) rules.value = value.map(r => ({ ...r }))
  },
  { immediate: true }
)

const activeOnly = computed(() =>
  (places.value ?? []).filter(p => p.active !== false)
)

const activeCount = computed(() => activeOnly.value.length)

const inactiveCount = computed(() =>
  (places.value ?? []).filter(p => p.active === false).length
)

const showForm = ref(false)
const editingId = ref<string | null>(null)

const form = reactive({
  name: '',
  lat: '',
  lng: '',
  photo: null as string | null
})

const photoInput = ref<HTMLInputElement | null>(null)
const photoError = ref('')

async function compressPhoto(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select an image file.')
  }

  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Image must be smaller than 10 MB.')
  }

  const imageUrl = URL.createObjectURL(file)

  try {
    const image = new Image()

    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve()
      image.onerror = () => reject(new Error('Could not load image.'))
      image.src = imageUrl
    })

    const maxSize = 1000
    const scale = Math.min(
      1,
      maxSize / Math.max(image.width, image.height)
    )

    const canvas = document.createElement('canvas')
    canvas.width = Math.round(image.width * scale)
    canvas.height = Math.round(image.height * scale)

    const ctx = canvas.getContext('2d')

    if (!ctx) {
      throw new Error('Could not process image.')
    }

    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)

    return canvas.toDataURL('image/jpeg', 0.72)
  } finally {
    URL.revokeObjectURL(imageUrl)
  }
}

async function handlePhoto(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]

  photoError.value = ''

  if (!file) return

  try {
    form.photo = await compressPhoto(file)
  } catch (error) {
    photoError.value = error instanceof Error
      ? error.message
      : 'Unable to upload photo.'
  }
}

const errors = reactive<Record<string, string>>({})
const banner = ref('')
const message = ref('')
const rulesBanner = ref('')
const rulesMessage = ref('')

function resetForm() {
  editingId.value = null
  showForm.value = false

  form.name = ''
  form.lat = ''
  form.lng = ''
  form.photo = null

  photoError.value = ''

  if (photoInput.value) {
    photoInput.value.value = ''
  }

  Object.keys(errors).forEach(k => delete errors[k])
}

function startEdit(p: Place) {
  editingId.value = p.id
  showForm.value = true

  form.name = p.name
  form.lat = String(p.lat)
  form.lng = String(p.lng)
  form.photo = p.photo ?? null

  photoError.value = ''
  message.value = ''
  banner.value = ''

  Object.keys(errors).forEach(k => delete errors[k])
}


async function submitPlace() {
  banner.value = ''
  message.value = ''
  photoError.value = ''

  Object.keys(errors).forEach(k => delete errors[k])

  const body = {
    name: form.name.trim(),
    lat: Number(form.lat),
    lng: Number(form.lng),
    photo: form.photo
  }

  try {
    const editing = !!editingId.value

    if (editingId.value) {
      await service.updatePlace(editingId.value, body)
    } else {
      await service.addPlace(body)
    }

    message.value = editing
      ? 'Pickup point updated.'
      : 'Pickup point added.'

    resetForm()
    await refreshPlaces()

  } catch (e) {
    const err = toApiError(e)

    if (err.fields) {
      Object.assign(errors, err.fields)
    }

    banner.value = err.message
  }
}


async function toggle(p: Place) {
  banner.value = ''
  message.value = ''

  try {
    await service.updatePlace(p.id, {
      active: p.active === false
    })

    message.value = p.active === false
      ? 'Pickup point reactivated successfully.'
      : 'Pickup point deactivated successfully.'

    await refreshPlaces()
  } catch (e) {
    banner.value = toApiError(e).message
  }
}

async function saveRules() {
  rulesBanner.value = ''
  rulesMessage.value = ''

  try {
    await service.saveFareRules(rules.value)

    rulesMessage.value =
      'Fare rules saved successfully. They apply to new bookings only.'

    await refreshRules()
  } catch (e) {
    rulesBanner.value = toApiError(e).message
  }
}
</script>

<template>
  <main class="transport-page">

    <!-- HERO HEADER -->

    <header class="transport-hero">
      <div>
        <p class="eyebrow">TRANSPORT MANAGEMENT</p>
        <h1>Routes and fares</h1>
        <p class="hero-description">
          Manage campus pickup locations, routes and transportation fares.
        </p>
      </div>
    </header>

    <!-- TABS -->

    <nav class="transport-tabs" aria-label="Transport sections">
      <button
        v-for="(label, key) in tabLabels"
        :key="key"
        type="button"
        :class="{ active: tab === key }"
        :aria-current="tab === key ? 'page' : undefined"
        @click="tab = key"
      >
        {{ label }}
      </button>
    </nav>

    <!-- LOCATIONS -->

    <section v-if="tab === 'locations'">

      <div class="section-heading">
        <div>
          <p class="eyebrow">LOCATION RECORDS</p>
          <h2>Campus pickup points</h2>
          <p class="section-description">
            Manage the official pickup and drop-off locations around campus.
          </p>
        </div>

        <button
          v-if="!showForm"
          type="button"
          class="primary-button"
          @click="showForm = true"
        >
          + Add location
        </button>
      </div>

      <!-- LOCATION SUMMARY -->

      <div class="location-summary">

        <div class="summary-item">
          <span class="summary-label">Total locations</span>
          <strong>{{ places?.length ?? 0 }}</strong>
        </div>

        <div class="summary-item">
          <span class="summary-label">Active locations</span>
          <strong class="green-text">{{ activeCount }}</strong>
        </div>

        <div class="summary-item">
          <span class="summary-label">Inactive locations</span>
          <strong class="muted-text">{{ inactiveCount }}</strong>
        </div>

      </div>

      <!-- NOTIFICATIONS -->

      <div v-if="banner" class="alert error-alert" role="alert">
        {{ banner }}
      </div>

      <div v-if="message" class="alert success-alert" role="status">
        {{ message }}
      </div>

      <!-- ADD / EDIT FORM -->

      <form
        v-if="showForm"
        class="location-form"
        novalidate
        @submit.prevent="submitPlace"
      >
        <div class="form-heading">
          <div>
            <p class="eyebrow">LOCATION DETAILS</p>
            <h3>{{ editingId ? 'Edit pickup point' : 'Add new pickup point' }}</h3>
          </div>

          <button
            type="button"
            class="close-form"
            aria-label="Close form"
            @click="resetForm"
          >
            ×
          </button>
        </div>

        <div class="form-grid">

          <div class="form-field full">
            <label for="pname">Location name</label>
            <input
              id="pname"
              v-model="form.name"
              class="form-input"
              placeholder="Example: CSU Main Gate"
              :aria-invalid="!!errors.name"
            />
            <small v-if="errors.name" class="field-error">
              {{ errors.name }}
            </small>
          </div>

          <div class="form-field">
            <label for="plat">Latitude</label>
            <input
              id="plat"
              v-model="form.lat"
              class="form-input"
              inputmode="decimal"
              placeholder="8.9552"
              :aria-invalid="!!errors.lat"
            />
            <small v-if="errors.lat" class="field-error">
              {{ errors.lat }}
            </small>
          </div>

          <div class="form-field">
            <label for="plng">Longitude</label>
            <input
              id="plng"
              v-model="form.lng"
              class="form-input"
              inputmode="decimal"
              placeholder="125.5975"
              :aria-invalid="!!errors.lng"
            />
            <small v-if="errors.lng" class="field-error">
              {{ errors.lng }}
            </small>
          </div>

        </div>
        <!-- LOCATION PHOTO UPLOAD -->
<div class="location-photo-upload">

  <label>Location Photo</label>

  <input
    ref="photoInput"
    type="file"
    accept="image/*"
    hidden
    @change="handlePhoto"
  />

  <button
    v-if="!form.photo"
    type="button"
    class="photo-upload-box"
    @click="photoInput?.click()"
  >
    <span>＋</span>
    <strong>Add Location Photo</strong>
    <small>Choose an image from your device (Max 10 MB)</small>
  </button>

  <div v-else class="photo-preview">
    <img :src="form.photo" alt="Location preview" />

    <button
      type="button"
      class="change-photo"
      @click="photoInput?.click()"
    >
      Change photo
    </button>

    <button
      type="button"
      class="remove-photo"
      @click="form.photo = null; if (photoInput) photoInput.value = ''"
    >
      Remove photo
    </button>
  </div>

  <small v-if="photoError" class="field-error">
    {{ photoError }}
  </small>

</div>

        <div class="form-actions">
          <button
            type="button"
            class="secondary-button"
            @click="resetForm"
          >
            Cancel
          </button>

          <button type="submit" class="primary-button">
            {{ editingId ? 'Save changes' : 'Add location' }}
          </button>
        </div>
      </form>

      <!-- LOADING -->

      <div v-if="pending" class="empty-state">
        Loading pickup locations...
      </div>

      <!-- EMPTY -->

      <div v-else-if="!places?.length" class="empty-state">
        <strong>No pickup locations yet</strong>
        <p>Add your first campus pickup location to get started.</p>
      </div>

      <!-- LOCATION CARDS -->

      <div v-else class="location-grid">

        <article
          v-for="(p, index) in places"
          :key="p.id"
          class="location-card"
          :class="{ inactive: p.active === false }"
        >
          <div class="location-card-top">
            <span class="location-number">
              LOCATION {{ String(index + 1).padStart(2, '0') }}
            </span>

            <span
              class="status-pill"
              :class="p.active === false ? 'inactive-status' : 'active-status'"
            >
              {{ p.active === false ? 'Inactive' : 'Active' }}
            </span>
          </div>

         <div class="location-card-content">

  <img
    v-if="p.photo"
    :src="p.photo"
    :alt="p.name"
    class="location-card-photo"
  />

  <h3>{{ p.name }}</h3>
            <p class="location-description">
              {{ p.description ?? 'Campus pickup and drop-off location.' }}
            </p>
          </div>

          <div class="coordinates">
            <span>COORDINATES</span>
            <strong>{{ p.lat }}, {{ p.lng }}</strong>
          </div>

          <div class="location-actions">
            <button
              type="button"
              class="edit-button"
              @click="startEdit(p)"
            >
              Edit location
            </button>

            <button
              type="button"
              class="deactivate-button"
              :class="{ reactivate: p.active === false }"
              @click="toggle(p)"
            >
              {{ p.active === false ? 'Reactivate' : 'Deactivate' }}
            </button>
          </div>
        </article>

      </div>
    </section>

    <!-- MAP -->

    <section v-else-if="tab === 'map'">

      <div class="section-heading">
        <div>
          <p class="eyebrow">CAMPUS NAVIGATION</p>
          <h2>Pickup location map</h2>
          <p class="section-description">
            View the active campus pickup points on the map.
          </p>
        </div>
      </div>

      <div class="map-card">
        <ClientOnly>
          <BookingMapPicker
            :places="activeOnly"
            :pickup-id="null"
            :destination-id="null"
            @select="() => {}"
          />

          <template #fallback>
            <div class="empty-state">Loading map...</div>
          </template>
        </ClientOnly>
      </div>
    </section>

    <!-- FARE RULES -->

    <section v-else>

      <div class="section-heading">
        <div>
          <p class="eyebrow">TRANSPORT PRICING</p>
          <h2>Fare configuration</h2>
          <p class="section-description">
            Configure starting fares, distance charges and fare ranges.
          </p>
        </div>
      </div>

      <div class="fare-information">
        <strong>How fares are calculated</strong>
        <p>
          Fare = starting fare + (distance in kilometers × added per kilometer).
          The range is added on top to determine the highest estimated fare.
        </p>
      </div>

      <div v-if="rulesBanner" class="alert error-alert" role="alert">
        {{ rulesBanner }}
      </div>

      <div v-if="rulesMessage" class="alert success-alert" role="status">
        {{ rulesMessage }}
      </div>

      <form
        class="fare-grid"
        novalidate
        @submit.prevent="saveRules"
      >
        <article
          v-for="r in rules"
          :key="r.transport"
          class="fare-card"
        >
          <div class="fare-card-heading">
            <span class="fare-label">TRANSPORT TYPE</span>
            <h3>{{ r.transport }}</h3>
          </div>

          <div class="fare-field">
            <label :for="`base-${r.transport}`">Starting fare</label>
            <div class="currency-input">
              <span>₱</span>
              <input
                :id="`base-${r.transport}`"
                v-model.number="r.baseFare"
                type="number"
                min="0"
                step="0.5"
              />
            </div>
          </div>

          <div class="fare-field">
            <label :for="`km-${r.transport}`">Added per kilometer</label>
            <div class="currency-input">
              <span>₱</span>
              <input
                :id="`km-${r.transport}`"
                v-model.number="r.perKm"
                type="number"
                min="0"
                step="0.5"
              />
            </div>
          </div>

          <div class="fare-field">
            <label :for="`range-${r.transport}`">Fare range</label>
            <div class="currency-input">
              <span>₱</span>
              <input
                :id="`range-${r.transport}`"
                v-model.number="r.range"
                type="number"
                min="0"
                step="0.5"
              />
            </div>
          </div>
        </article>

        <div class="fare-save">
          <button type="submit" class="primary-button">
            Save fare rules
          </button>
        </div>
      </form>
    </section>

  </main>
</template>

<style scoped>

/* MAIN PAGE */

.transport-page {
  width: 100%;
  max-width: 1500px;
  margin: 0 auto;
  padding: 26px 36px 45px;
  box-sizing: border-box;
  color: #24382d;
}

/* HERO HEADER */

.transport-hero {
  min-height: 115px;
  display: flex;
  align-items: center;
  padding: 24px 30px;
  margin-bottom: 22px;
  border: 1px solid #e1eee3;
  border-left: 4px solid #17613d;
  border-radius: 16px;
  background:
    radial-gradient(ellipse at 95% 100%, rgba(193,229,201,.4), transparent 42%),
    linear-gradient(110deg, #fff 15%, #f4faf4 100%);
  box-shadow: 0 5px 18px rgba(23,97,61,.045);
}

.eyebrow {
  margin: 0 0 6px;
  color: #28724c;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 1.1px;
}

.transport-hero h1 {
  margin: 0;
  color: #1e3428;
  font-size: 28px;
  font-weight: 800;
  line-height: 1.25;
}

.hero-description {
  margin: 7px 0 0;
  color: #748078;
  font-size: 13px;
  line-height: 1.6;
}

/* TABS */

.transport-tabs {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 5px;
  padding: 4px;
  margin-bottom: 26px;
  border-radius: 50px;
  background: #e9ede8;
}

.transport-tabs button {
  min-height: 42px;
  padding: 9px;
  border: 0;
  border-radius: 50px;
  background: transparent;
  color: #435448;
  font-family: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: background .2s, color .2s;
}

.transport-tabs button.active {
  background: #17613d;
  color: white;
  box-shadow: 0 3px 9px rgba(23,97,61,.18);
}

/* SECTION HEADINGS */

.section-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 18px;
  margin-bottom: 20px;
}

.section-heading h2 {
  margin: 0;
  font-size: 19px;
  font-weight: 800;
}

.section-description {
  margin: 6px 0 0;
  color: #7a867e;
  font-size: 12px;
  line-height: 1.7;
}

/* BUTTONS */

.primary-button,
.secondary-button,
.edit-button,
.deactivate-button {
  min-height: 38px;
  padding: 9px 16px;
  border-radius: 50px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: background .2s, transform .2s;
}

.primary-button {
  border: 1px solid #17613d;
  background: #17613d;
  color: white;
  box-shadow: 0 3px 10px rgba(23,97,61,.12);
}

.primary-button:hover {
  background: #104b2e;
  transform: translateY(-1px);
}

.secondary-button,
.edit-button {
  border: 1px solid #d6dfd7;
  background: white;
  color: #17613d;
}

.secondary-button:hover,
.edit-button:hover {
  background: #eef5ef;
}

.deactivate-button {
  border: 1px solid #e6cecb;
  background: white;
  color: #b13c37;
}

.deactivate-button:hover {
  background: #fff0ee;
}

.deactivate-button.reactivate {
  border-color: #c8dfce;
  color: #17613d;
}

.deactivate-button.reactivate:hover {
  background: #edf6ef;
}

/* LOCATION SUMMARY */

.location-summary {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
  margin-bottom: 22px;
}

.summary-item {
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
  padding: 16px 19px;
  border: 1px solid #e9eee8;
  border-radius: 13px;
  background: white;
  box-shadow: 0 3px 12px rgba(30,60,40,.035);
  transition: transform .25s ease, box-shadow .25s ease;
}

.summary-item:hover {
  transform: translateY(-3px);
  box-shadow: 0 9px 20px rgba(30,60,40,.08);
}

.summary-label {
  color: #7b887f;
  font-size: 11px;
  font-weight: 600;
}

.summary-item strong {
  font-size: 23px;
  font-weight: 800;
}

.green-text {
  color: #24734b;
}

.muted-text {
  color: #89938c;
}

/* LOCATION CARDS */

.location-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0,1fr));
  gap: 18px;
}

.location-card {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 235px;
  padding: 20px 22px;
  overflow: hidden;
  border: 1px solid #e9eee8;
  border-bottom: 2px solid #24754a;
  border-radius: 15px;
  background: white;
  box-shadow: 0 4px 16px rgba(30,60,40,.04);
  transition: transform .25s ease, box-shadow .25s ease, border-color .25s ease;
}

.location-card:hover {
  transform: translateY(-4px);
  border-color: #8bc9a0;
  border-bottom-color: #24754a;
  box-shadow:
    0 0 0 2px rgba(36,117,74,.08),
    0 0 18px rgba(36,117,74,.20),
    0 10px 25px rgba(36,117,74,.10);
}

.location-card.inactive {
  background: #fcfcfb;
  border-bottom-color: #c6ceca;
}

.location-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 20px;
}

.location-number {
  color: #859188;
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 1.1px;
}

.status-pill {
  padding: 5px 10px;
  border-radius: 50px;
  font-size: 10px;
  font-weight: 700;
}

.active-status {
  background: #e1f2e7;
  color: #17613d;
}

.inactive-status {
  background: #f0eeee;
  color: #777;
}

.location-card-content {
  flex: 1;
}

.location-card-content h3 {
  margin: 0 0 7px;
  color: #24382d;
  font-size: 16px;
  font-weight: 800;
}

.location-description {
  margin: 0;
  color: #77847b;
  font-size: 12px;
  line-height: 1.6;
}

.coordinates {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 11px 13px;
  margin-top: 15px;
  border-radius: 9px;
  background: #f1f6f1;
}

.coordinates span {
  color: #7b897e;
  font-size: 9px;
  font-weight: 800;
  letter-spacing: .9px;
}

.coordinates strong {
  color: #386448;
  font-size: 11px;
  font-weight: 700;
}

.location-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 9px;
  margin-top: 14px;
}

.location-actions button {
  min-height: 36px;
  padding: 8px 14px;
}

/* FORM */

.location-form {
  padding: 22px;
  margin-bottom: 22px;
  border: 1px solid #e3ebe3;
  border-radius: 15px;
  background: white;
  box-shadow: 0 5px 18px rgba(30,60,40,.045);
}

.form-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}

.form-heading h3 {
  margin: 0;
  font-size: 17px;
}

.close-form {
  width: 34px;
  height: 34px;
  border: 1px solid #e3e9e3;
  border-radius: 50%;
  background: white;
  color: #59675e;
  font-size: 21px;
  cursor: pointer;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2,minmax(0,1fr));
  gap: 16px;
}

.form-field {
  min-width: 0;
}

.form-field.full {
  grid-column: 1 / -1;
}

.form-field label,
.fare-field label {
  display: block;
  margin-bottom: 8px;
  color: #33483a;
  font-size: 12px;
  font-weight: 700;
}

.form-input {
  width: 100%;
  height: 43px;
  padding: 0 13px;
  box-sizing: border-box;
  border: 1px solid #dce5dc;
  border-radius: 9px;
  background: white;
  font: inherit;
  font-size: 13px;
  outline: none;
}

.form-input:focus {
  border-color: #24754a;
  box-shadow: 0 0 0 3px rgba(36,117,74,.09);
}

.field-error {
  display: block;
  margin-top: 5px;
  color: #b13c37;
  font-size: 11px;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 9px;
  margin-top: 20px;
}

/* ALERTS */

.alert {
  padding: 12px 15px;
  margin-bottom: 16px;
  border-radius: 10px;
  font-size: 12px;
}

.error-alert {
  background: #fbeae8;
  color: #a43d36;
}

.success-alert {
  background: #e6f3e9;
  color: #17613d;
}

/* EMPTY STATE */

.empty-state {
  padding: 45px 18px;
  border: 1px dashed #dce6dc;
  border-radius: 14px;
  background: white;
  color: #77847b;
  font-size: 13px;
  text-align: center;
  line-height: 1.7;
}

.empty-state strong {
  color: #263a2e;
  font-size: 15px;
}

/* MAP */

.map-card {
  padding: 12px;
  overflow: hidden;
  border: 1px solid #e9eee8;
  border-radius: 16px;
  background: white;
  box-shadow: 0 4px 16px rgba(30,60,40,.04);
}

/* FARE INFORMATION */

.fare-information {
  padding: 17px 20px;
  margin-bottom: 20px;
  border: 1px solid #e6eee4;
  border-radius: 12px;
  background: #eef5ec;
}

.fare-information strong {
  color: #245e3d;
  font-size: 14px;
}

.fare-information p {
  margin: 7px 0 0;
  color: #65766a;
  font-size: 12px;
  line-height: 1.7;
}

/* FARE CARDS */

.fare-grid {
  display: grid;
  grid-template-columns: repeat(2,minmax(0,1fr));
  gap: 17px;
}

.fare-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
  padding: 21px;
  overflow: hidden;
  border: 1px solid #e9eee8;
  border-bottom: 2px solid #24754a;
  border-radius: 15px;
  background: white;
  box-shadow: 0 4px 16px rgba(30,60,40,.04);
  transition: transform .25s ease, box-shadow .25s ease, border-color .25s ease;
}

.fare-card:hover {
  transform: translateY(-4px);
  border-color: #8bc9a0;
  border-bottom-color: #24754a;
  box-shadow:
    0 0 0 2px rgba(36,117,74,.08),
    0 0 18px rgba(36,117,74,.20),
    0 10px 25px rgba(36,117,74,.10);
}

.fare-card-heading {
  padding-bottom: 14px;
  border-bottom: 1px solid #edf0ec;
}

.fare-label {
  color: #839087;
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 1px;
}

.fare-card-heading h3 {
  margin: 7px 0 0;
  color: #245e3d;
  font-size: 18px;
}

.fare-field {
  min-width: 0;
}

.currency-input {
  display: flex;
  align-items: center;
  height: 43px;
  border: 1px solid #dce5dc;
  border-radius: 9px;
  overflow: hidden;
}

.currency-input span {
  padding: 0 12px;
  color: #24754a;
  font-size: 13px;
  font-weight: 800;
}

.currency-input input {
  width: 100%;
  height: 100%;
  min-width: 0;
  padding: 0 10px;
  border: 0;
  outline: none;
  font: inherit;
  font-size: 13px;
}

.currency-input:focus-within {
  border-color: #24754a;
  box-shadow: 0 0 0 3px rgba(36,117,74,.09);
}

.fare-save {
  grid-column: 1 / -1;
  display: flex;
  justify-content: flex-end;
  margin-top: 4px;
}

/* TABLET */

@media (max-width: 1050px) {
  .transport-page {
    padding: 24px 25px 40px;
  }
}

/* MOBILE */

@media (max-width: 680px) {

  .transport-page {
    padding: 20px 15px 32px;
    overflow-x: hidden;
  }

  .transport-hero {
    min-height: 105px;
    padding: 19px;
    margin-bottom: 19px;
    border-radius: 13px;
  }

  .transport-hero h1 {
    font-size: 24px;
  }

  .hero-description {
    font-size: 11px;
  }

  .transport-tabs {
    margin-bottom: 22px;
  }

  .transport-tabs button {
    min-height: 39px;
    padding: 7px 4px;
    font-size: 11px;
  }

  .section-heading {
    align-items: flex-start;
    flex-direction: column;
    gap: 13px;
  }

  .section-heading h2 {
    font-size: 18px;
  }

  .section-description {
    font-size: 11px;
  }

  .section-heading > button {
    width: 100%;
  }

  /* HORIZONTAL LOCATION SUMMARY */

  .location-summary {
    display: grid;
    grid-template-columns: unset;
    grid-auto-flow: column;
    grid-auto-columns: 82%;

    gap: 13px;

    overflow-x: auto;
    overflow-y: hidden;

    padding: 3px 2px 14px;
    margin-bottom: 18px;

    scroll-snap-type: x mandatory;
    scroll-behavior: smooth;
    -webkit-overflow-scrolling: touch;

    scrollbar-width: thin;
    scrollbar-color: #b6cfc0 transparent;
  }

  .location-summary::-webkit-scrollbar {
    height: 4px;
  }

  .location-summary::-webkit-scrollbar-track {
    background: transparent;
  }

  .location-summary::-webkit-scrollbar-thumb {
    background: #b6cfc0;
    border-radius: 20px;
  }

  .summary-item {
    min-width: 0;
    min-height: 100px;
    justify-content: center;
    padding: 17px 20px;
    border-radius: 13px;
    scroll-snap-align: start;
  }

  .summary-label {
    font-size: 11px;
  }

  .summary-item strong {
    font-size: 24px;
  }

  .location-grid,
  .fare-grid {
    grid-template-columns: 1fr;
    gap: 14px;
  }

  .location-card {
    min-height: 220px;
    padding: 18px;
    border-radius: 13px;
  }

  .location-card-top {
    margin-bottom: 17px;
  }

  .location-card-content h3 {
    font-size: 15px;
  }

  .location-description {
    font-size: 11px;
  }

  .location-actions button {
    flex: 1;
  }

  .location-form {
    padding: 17px;
  }

  .form-grid {
    grid-template-columns: 1fr;
    gap: 14px;
  }

  .form-field.full {
    grid-column: auto;
  }

  .form-actions button {
    flex: 1;
  }

  .fare-card {
    padding: 19px;
    border-radius: 13px;
  }

  .fare-save {
    grid-column: auto;
  }

  .fare-save button {
    width: 100%;
  }

  .map-card {
    padding: 8px;
  }

  /* Disable hover movement on touch screens */

  .location-card:hover,
  .fare-card:hover,
  .summary-item:hover {
    transform: none;
  }
}

/* SMALL MOBILE */

@media (max-width: 380px) {
  .location-summary {
    grid-auto-columns: 90%;
  }

  .transport-page {
    padding-left: 12px;
    padding-right: 12px;
  }

  .transport-hero {
    padding: 17px;
  }
}

/* TOUCH DEVICES */

@media (hover: none) {
  .location-card:hover,
  .fare-card:hover,
  .summary-item:hover {
    transform: none;
  }
}

/* ACCESSIBILITY */

.transport-page button:focus-visible {
  outline: 3px solid rgba(23,97,61,.25);
  outline-offset: 3px;
}

@media (prefers-reduced-motion: reduce) {
  .location-card,
  .fare-card,
  .summary-item,
  .transport-tabs button,
  .primary-button {
    transition: none;
  }

  .location-card:hover,
  .fare-card:hover,
  .summary-item:hover,
  .primary-button:hover {
    transform: none;
  }
}


.location-photo-upload {
  margin-bottom: 18px;
}

.photo-upload-box {
  min-height: 145px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 9px;
  padding: 20px;
  margin-top: 8px;
  border: 2px dashed #b7cbbd;
  border-radius: 14px;
  background: #f8fbf9;
  cursor: pointer;
  text-align: center;
}

.photo-upload-box:hover {
  border-color: #17613d;
  background: #eff7f1;
}

.photo-upload-box small {
  color: #77847b;
  font-size: 12px;
}

.photo-preview {
  position: relative;
  margin-top: 10px;
  border-radius: 14px;
  overflow: hidden;
  background: #f1f5f2;
}

.photo-preview img {
  display: block;
  width: 100%;
  max-height: 230px;
  object-fit: cover;
}

.remove-photo {
  margin: 10px;
  color: #a52a2a;
  background: #fff0f0;
  border: 1px solid #f0cccc;
  border-radius: 8px;
  padding: 8px 14px;
}

.change-photo {
  margin-top: 10px;
  color: #17613d;
  background: #eaf3ed;
  border: 0;
  border-radius: 8px;
  padding: 9px 14px;
  cursor: pointer;
}
/* LOCATION CARD PHOTO */
.location-card-photo {
  display: block;
  width: 100%;
  height: 160px;
  margin-bottom: 14px;
  border-radius: 12px;
  object-fit: cover;
}

</style>
