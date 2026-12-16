<script setup lang="ts">
import type { FareOption } from '~/types/api'
import { useTransportService } from '~/services/transport'

const service = useTransportService()
const auth = useAuthStore()
const isDriver = computed(() => auth.role === 'driver')
const backTo = computed(() => {
  if (isDriver.value) return '/driver/account'
  return auth.role === 'passenger' ? '/user/account' : '/'
})

const { data: places } = await useAsyncData(
  'routes-places',
  () => service.places(),
  { server: false }
)

const { data: rules } = await useAsyncData(
  'routes-rules',
  () => service.rules(),
  { server: false }
)

const from = ref('')
const to = ref('')
const transport = ref<FareOption['transport'] | ''>('')

const fares = ref<FareOption[]>([])
const error = ref('')
const calculating = ref(false)


let requestId = 0

/* =========================================
   TRANSPORT OPTIONS
========================================= */

const transportOptions = computed(() =>
  (rules.value ?? []).map(r => r.transport)
)

const selectedFare = computed(() =>
  fares.value.find(f => f.transport === transport.value)
)

const canCalculate = computed(() =>
  !!from.value &&
  !!to.value &&
  from.value !== to.value &&
  !!transport.value &&
  !calculating.value
)

/* =========================================
   DISTANCE CALCULATION
========================================= */

const distance = computed(() => {
  const pickup = places.value?.find(
    p => p.id === from.value
  )

  const destination = places.value?.find(
    p => p.id === to.value
  )

  if (!pickup || !destination) return null

  const toRad = (value: number) =>
    value * Math.PI / 180

  const earthRadius = 6371

  const dLat = toRad(
    destination.lat - pickup.lat
  )

  const dLng = toRad(
    destination.lng - pickup.lng
  )

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(pickup.lat)) *
    Math.cos(toRad(destination.lat)) *
    Math.sin(dLng / 2) ** 2

  const c = 2 * Math.atan2(
    Math.sqrt(a),
    Math.sqrt(Math.max(0, 1 - a))
  )

  return earthRadius * c
})

const distanceLabel = computed(() => {
  if (distance.value === null) return ''

  return `~${distance.value.toFixed(1)} km`
})

/* =========================================
   RESET PREVIOUS RESULTS
========================================= */

watch([from, to, transport], () => {
  requestId++
  fares.value = []
  error.value = ''
  calculating.value = false
}, { flush: 'sync' })

/* =========================================
   CALCULATE FARE
========================================= */

async function calculateFare() {
  error.value = ''
  fares.value = []

  if (!from.value || !to.value) {
    error.value = 'Choose a pickup point and destination.'
    return
  }

  if (from.value === to.value) {
    error.value = 'Choose two different places.'
    return
  }

  if (!transport.value) {
    error.value = 'Choose a transport type.'
    return
  }

  const currentRequest = ++requestId

  calculating.value = true

  try {
    const result = await service.fares(
      from.value,
      to.value
    )

    if (currentRequest !== requestId) return

    fares.value = result

    if (!selectedFare.value) {
      error.value = 'No fare is available for this transport.'
    }
  } catch (e) {
    if (currentRequest === requestId) {
      error.value = toApiError(e).message
    }
  } finally {
    if (currentRequest === requestId) {
      calculating.value = false
    }
  }
}
</script>
<template>
  <main class="routes-page">

    <!-- BACK LINK -->

    <NuxtLink
      :to="backTo"
      class="routes-back"
    >
      <svg
        class="back-arrow"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M19 12H5" />
        <path d="m12 19-7-7 7-7" />
      </svg>

      <span>Back</span>
    </NuxtLink>

    <!-- PAGE HEADING -->

    <header class="routes-heading">
      <h1>Routes and fares</h1>

      <p>
        Fares are estimates based on straight-line distance.
        The final fare is agreed with the driver within
        the range shown.
      </p>
    </header>

    <!-- FARE CALCULATOR -->

    <section class="fare-card">
      <h2>Check a fare</h2>

      <form @submit.prevent="calculateFare">

        <!-- PICKUP AND DESTINATION -->

        <div class="route-fields">

          <div class="route-field">

            <div class="route-marker">
              <svg class="route-pin" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 2a8 8 0 0 0-8 8c0 6 8 12 8 12s8-6 8-12a8 8 0 0 0-8-8Z" />
                <circle cx="12" cy="10" r="3" fill="white" />
              </svg>
            </div>

            <div class="field-content">
              <label for="from">From</label>

              <div class="select-wrapper">
                <select
                  id="from"
                  v-model="from"
                >
                  <option value="">
                    Choose pickup point
                  </option>

                  <option
                    v-for="p in places ?? []"
                    :key="p.id"
                    :value="p.id"
                    :disabled="p.id === to"
                  >
                    {{ p.name }}
                  </option>
                </select>

                <svg
                  class="select-arrow"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </div>
            </div>
          </div>

          <div class="route-field">

            <div class="route-marker">
              <svg class="route-pin" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 2a8 8 0 0 0-8 8c0 6 8 12 8 12s8-6 8-12a8 8 0 0 0-8-8Z" />
                <circle cx="12" cy="10" r="3" fill="white" />
              </svg>
            </div>

            <div class="field-content">
              <label for="to">To</label>

              <div class="select-wrapper">
                <select
                  id="to"
                  v-model="to"
                >
                  <option value="">
                    Choose destination
                  </option>

                  <option
                    v-for="p in places ?? []"
                    :key="p.id"
                    :value="p.id"
                    :disabled="p.id === from"
                  >
                    {{ p.name }}
                  </option>
                </select>

                <svg
                  class="select-arrow"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </div>
            </div>
          </div>

        </div>

        <!-- TRANSPORT TYPE -->

        <fieldset class="transport-section">
          <legend>Transport type</legend>

          <div class="transport-options">
            <button
              v-for="option in transportOptions"
              :key="option"
              type="button"
              class="transport-button"
              :class="{
                'is-selected': transport === option
              }"
              :aria-pressed="transport === option"
              @click="transport = option"
            >
              {{ option }}
            </button>
          </div>
        </fieldset>

        <!-- CALCULATE FARE BUTTON -->

        <button
          type="submit"
          class="calculate-button"
          :disabled="!canCalculate"
        >
          {{
            calculating
              ? 'Calculating...'
              : 'Calculate fare'
          }}
        </button>

        <!-- ERROR MESSAGE -->

        <p
          v-if="error"
          class="fare-error"
          role="alert"
        >
          {{ error }}
        </p>

        <!-- ESTIMATED FARE -->

        <div
          v-if="selectedFare"
          class="estimated-fare"
          role="status"
        >
          <div class="estimate-info">
            <span class="estimate-label">
              Estimated fare
            </span>

            <span class="estimate-distance">
              {{ distanceLabel }}
            </span>
          </div>

          <div class="estimate-price">
            &#8369;{{ selectedFare.fareMin }}
            &ndash;
            &#8369;{{ selectedFare.fareMax }}
          </div>
        </div>

      </form>
    </section>

    <!-- FARE COMPUTATION TABLE -->

    <section class="fare-rules">
      <h2>How fares are computed</h2>

      <div
        v-if="rules"
        class="table-container"
      >
        <table class="fare-table">
          <thead>
            <tr>
              <th scope="col">Transport</th>

              <th scope="col">
                Starting fare
              </th>

              <th scope="col">
                Added per km
              </th>

              <th scope="col">
                Range (Up to)
              </th>
            </tr>
          </thead>

          <tbody>
            <tr
              v-for="r in rules"
              :key="r.transport"
            >
              <th scope="row">
                {{ r.transport }}
              </th>

              <td>
                &#8369;{{ r.baseFare }}
              </td>

              <td>
                &#8369;{{ r.perKm }}
              </td>

              <td>
                &#8369;{{ r.range }} more
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <p
        v-else
        class="loading-text"
      >
        Loading fare rules...
      </p>
    </section>

  </main>
</template>

<style scoped>
/* =========================================
   PAGE LAYOUT AND DESIGN TOKENS
========================================= */

.routes-page {
  --routes-green: #17613d;
  --routes-green-dark: #10482e;
  --routes-text: #17251d;
  --routes-muted: #68736d;
  --routes-border: #e1e7e2;

  --title-size: 32px;
  --section-size: 22px;
  --body-size: 16px;
  --secondary-size: 14px;

  width: 100%;
  max-width: 840px;

  margin: 0 auto;
  padding: 32px 24px 40px;

  color: var(--routes-text);

  font-family: inherit;
  font-size: var(--body-size);
  line-height: 1.5;

  box-sizing: border-box;
}

.routes-page *,
.routes-page *::before,
.routes-page *::after {
  box-sizing: border-box;
}

/* =========================================
   BACK LINK
========================================= */

.routes-back {
  display: inline-flex;

  align-items: center;

  gap: 8px;

  margin: 0 0 20px;

  color: var(--routes-green) !important;

  font-size: 14px;
  font-weight: 600;

  line-height: 1.5;

  text-decoration: none !important;

  transition: color 0.2s ease;
}

.routes-back:hover {
  color: var(--routes-green-dark) !important;

  text-decoration: none !important;
}

.routes-back span {
  text-decoration: none !important;
}

.back-arrow {
  display: block;

  width: 20px;
  height: 20px;

  flex-shrink: 0;
}

/* =========================================
   PAGE HEADING
========================================= */

.routes-heading {
  margin: 0 0 24px;
}

.routes-heading h1 {
  margin: 0 0 8px !important;

  color: var(--routes-text);

  font-size: var(--title-size) !important;
  font-weight: 750;

  line-height: 1.25;
  letter-spacing: normal;
}

.routes-heading p {
  margin: 0 !important;

  color: var(--routes-muted);

  font-size: var(--body-size);
  font-weight: 400;

  line-height: 1.6;
}

/* =========================================
   FARE CALCULATOR CARD
========================================= */

.fare-card {
  width: 100%;

  margin: 0 0 24px;
  padding: 24px;

  background: #ffffff;

  border: 1px solid var(--routes-border);
  border-radius: 18px;

  box-shadow:
    0 4px 16px rgba(25, 60, 40, 0.045);
}

.fare-card h2,
.fare-rules h2 {
  margin: 0 0 18px !important;

  color: var(--routes-text);

  font-size: var(--section-size) !important;
  font-weight: 700;

  line-height: 1.3;
  letter-spacing: normal;
}

.fare-card form {
  margin: 0;
}

/* =========================================
   PICKUP AND DESTINATION FIELDS
========================================= */

.route-fields {
  position: relative;

  display: flex;
  flex-direction: column;

  gap: 16px;

  margin-bottom: 22px;
}

.route-field {
  display: grid;

  grid-template-columns: 24px minmax(0, 1fr);

  align-items: stretch;

  gap: 12px;
}

.field-content {
  min-width: 0;
}

.field-content label {
  display: block;

  margin: 0 0 6px !important;

  color: var(--routes-green);

  font-size: 14px;
  font-weight: 650;

  line-height: 1.4;
}

/* =========================================
   CONNECTED ROUTE DOTS
========================================= */

.route-marker {
  position: relative;

  display: flex;

  justify-content: center;

  padding-top: 36px;
}

.route-pin {
  width: 26px;
  height: 26px;
  flex-shrink: 0;
  color: var(--routes-green);
}

.route-field:first-child .route-marker::after {
  position: absolute;

  top: 65px;
  bottom: -50px;
  left: 50%;

  border-left: 2px dashed #8ab39b;

  transform: translateX(-50%);

  content: '';
}

/* =========================================
   SELECT INPUTS
========================================= */

.select-wrapper {
  position: relative;

  width: 100%;
}

.select-wrapper select {
  display: block;

  width: 100%;
  min-width: 0;
  min-height: 46px;

  margin: 0 !important;
  padding: 11px 36px 11px 14px !important;

  background: #ffffff;

  color: var(--routes-text);

  border: 1px solid #cfd8d1;
  border-radius: 11px;

  font-family: inherit;
  font-size: 15px;

  line-height: 1.4;

  appearance: none;
  -webkit-appearance: none;

  outline: none;

  cursor: pointer;

  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease;
}

.select-wrapper select:focus {
  border-color: var(--routes-green);

  box-shadow:
    0 0 0 3px rgba(23, 97, 61, 0.1);
}

.select-arrow {
  position: absolute;

  top: 50%;
  right: 12px;

  width: 18px;
  height: 18px;

  color: var(--routes-text);

  transform: translateY(-50%);

  pointer-events: none;
}

/* =========================================
   TRANSPORT SECTION
========================================= */

.transport-section {
  min-width: 0;

  margin: 0 0 20px !important;
  padding: 0 !important;

  background: transparent !important;

  border: none !important;

  box-shadow: none !important;
}

.transport-section legend {
  display: block;

  width: 100%;

  margin: 0 0 10px !important;
  padding: 0 !important;

  color: var(--routes-text);

  font-size: 16px;
  font-weight: 650;
}

.transport-options {
  display: grid;

  grid-template-columns: repeat(2, minmax(0, 1fr));

  gap: 12px;
}

/* =========================================
   TRANSPORT BUTTONS
========================================= */

.transport-button {
  display: flex !important;

  align-items: center;
  justify-content: center;

  width: 100%;
  min-width: 0;
  min-height: 46px;

  margin: 0 !important;
  padding: 11px 12px !important;

  background: #ffffff !important;

  color: var(--routes-text) !important;

  border: 1px solid #cfd8d1 !important;
  border-radius: 11px !important;

  font-family: inherit;
  font-size: 15px !important;
  font-weight: 600 !important;

  line-height: 1.4;

  box-shadow: none !important;

  cursor: pointer;

  transition:
    background 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease;
}

.transport-button:hover:not(.is-selected) {
  border-color: var(--routes-green) !important;
}

/* GREEN ONLY WHEN SELECTED */

.transport-button.is-selected {
  background: var(--routes-green) !important;

  color: #ffffff !important;

  border-color: var(--routes-green) !important;
}

/* =========================================
   CALCULATE FARE BUTTON
========================================= */

.calculate-button {
  display: flex !important;

  align-items: center;
  justify-content: center;

  width: 100%;
  min-height: 46px;

  margin: 0 !important;
  padding: 12px 18px !important;

  background: var(--routes-green) !important;

  color: #ffffff !important;

  border: none !important;
  border-radius: 999px !important;

  font-family: inherit;
  font-size: 16px !important;
  font-weight: 650 !important;

  line-height: 1.4;

  box-shadow: none !important;

  cursor: pointer;

  transition:
    background 0.2s ease,
    opacity 0.2s ease;
}

.calculate-button:hover:not(:disabled) {
  background: var(--routes-green-dark) !important;
}

.calculate-button:disabled {
  opacity: 0.5;

  cursor: not-allowed;
}

/* =========================================
   ESTIMATED FARE
========================================= */

.estimated-fare {
  display: grid;

  grid-template-columns: 1fr 1fr;

  align-items: center;

  width: 100%;

  margin-top: 14px;
  padding: 14px 16px;

  background: #e0f2e5;

  border-radius: 12px;
}

.estimate-info {
  display: flex;
  flex-direction: column;

  justify-content: center;

  gap: 3px;

  min-width: 0;

  padding-right: 12px;
}

.estimate-label {
  color: var(--routes-green);

  font-size: 16px;
  font-weight: 700;

  line-height: 1.4;
}

.estimate-distance {
  color: #52665a;

  font-size: 14px;
  font-weight: 400;

  line-height: 1.4;
}

.estimate-price {
  display: flex;

  align-items: center;
  justify-content: center;

  align-self: stretch;

  min-width: 0;

  padding-left: 12px;

  color: var(--routes-text);

  border-left: 1px solid #a9cfb5;

  font-size: 22px;
  font-weight: 750;

  line-height: 1.3;
  text-align: center;

  white-space: nowrap;
}

/* =========================================
   ERROR MESSAGE
========================================= */

.fare-error {
  margin: 14px 0 0 !important;
  padding: 12px 14px;

  background: #fbeaea;

  color: #9b1c1c;

  border-radius: 10px;

  font-size: 14px;
}

/* =========================================
   FARE COMPUTATION SECTION
========================================= */

.fare-rules {
  width: 100%;

  margin: 0;
}

.fare-rules h2 {
  margin-bottom: 14px !important;
}

/* =========================================
   TABLE CONTAINER
========================================= */

.table-container {
  width: 100%;

  overflow-x: auto;

  background: #ffffff;

  border: 1px solid var(--routes-border);
  border-radius: 14px;

  box-shadow:
    0 4px 14px rgba(25, 60, 40, 0.04);
}

/* =========================================
   FARE TABLE
========================================= */

.fare-table {
  width: 100%;

  margin: 0 !important;

  border-collapse: collapse;
  table-layout: fixed;

  font-family: inherit;
  font-size: 15px;
}

.fare-table thead {
  background: var(--routes-green);

  color: #ffffff;
}

.fare-table thead th {
  padding: 14px 10px !important;

  background: var(--routes-green) !important;

  color: #ffffff !important;

  border: none;
  border-right: 1px solid rgba(255, 255, 255, 0.2);

  font-size: 14px;
  font-weight: 650;

  line-height: 1.4;
  text-align: center;
  vertical-align: middle;

  text-transform: none;
}

.fare-table thead th:last-child {
  border-right: none;
}

.fare-table tbody th,
.fare-table tbody td {
  padding: 16px 10px !important;

  background: #ffffff;

  color: var(--routes-text);

  border: none;
  border-bottom: 1px solid #e7ece8;
  border-right: 1px solid #e7ece8;

  font-size: 15px;

  line-height: 1.4;
  text-align: center;
  vertical-align: middle;
}

.fare-table tbody th {
  font-weight: 650;
}

.fare-table tbody td {
  font-weight: 400;
}

.fare-table tbody tr:last-child th,
.fare-table tbody tr:last-child td {
  border-bottom: none;
}

.fare-table tbody td:last-child {
  border-right: none;
}

.loading-text {
  color: var(--routes-muted);

  font-size: 14px;
}

/* =========================================
   ACCESSIBILITY
========================================= */

.routes-back:focus-visible,
.transport-button:focus-visible,
.calculate-button:focus-visible {
  outline: 2px solid var(--routes-green);
  outline-offset: 3px;
}

/* =========================================
   DESKTOP
========================================= */

@media (min-width: 768px) {

  .routes-page {
    padding-top: 32px;
  }

  .routes-heading {
    margin-bottom: 28px;
  }

  .fare-card {
    padding: 26px 28px;

    margin-bottom: 28px;
  }

  .route-fields {
    gap: 18px;

    margin-bottom: 24px;
  }

  .transport-options {
    gap: 14px;
  }

  .transport-button,
  .calculate-button {
    min-height: 48px;
  }

  .estimated-fare {
    padding: 16px 20px;
  }

  .estimate-price {
    font-size: 24px;
  }

  .fare-table thead th {
    padding: 16px 12px !important;
  }

  .fare-table tbody th,
  .fare-table tbody td {
    padding: 18px 12px !important;
  }
}

/* =========================================
   MOBILE
========================================= */

@media (max-width: 767px) {

  .routes-page {
    --title-size: 28px;
    --section-size: 20px;
    --body-size: 15px;

    max-width: none;

    padding: 28px 16px 110px;
  }

  .routes-back {
    gap: 8px;

    margin-bottom: 18px;

    font-size: 14px;
  }

  .back-arrow {
    width: 19px;
    height: 19px;
  }

  .routes-heading {
    margin-bottom: 20px;
  }

  .routes-heading h1 {
    margin-bottom: 8px !important;
  }

  .routes-heading p {
    font-size: 15px;

    line-height: 1.6;
  }

  .fare-card {
    padding: 18px 16px;

    margin-bottom: 22px;

    border-radius: 16px;
  }

  .fare-card h2 {
    margin-bottom: 16px !important;
  }

  .route-fields {
    gap: 14px;

    margin-bottom: 20px;
  }

  .route-field {
    grid-template-columns: 18px minmax(0, 1fr);

    gap: 10px;
  }

  .route-pin {
    width: 24px;
    height: 24px;
  }

  .route-marker {
    padding-top: 36px;
  }

  .route-field:first-child .route-marker::after {
    top: 63px;
    bottom: -46px;
  }

  .field-content label {
    font-size: 14px;
  }

  .select-wrapper select {
    min-height: 44px;

    padding: 10px 32px 10px 12px !important;

    font-size: 14px;
  }

  .select-arrow {
    right: 10px;

    width: 17px;
    height: 17px;
  }

  .transport-section {
    margin-bottom: 16px !important;
  }

  .transport-section legend {
    font-size: 15px;
  }

  .transport-options {
    gap: 10px;
  }

  .transport-button {
    min-height: 44px;

    padding: 10px !important;

    font-size: 14px !important;
  }

  .calculate-button {
    min-height: 44px;

    font-size: 15px !important;
  }

  .estimated-fare {
    margin-top: 12px;
    padding: 12px 14px;

    border-radius: 11px;
  }

  .estimate-label {
    font-size: 14px;
  }

  .estimate-distance {
    font-size: 13px;
  }

  .estimate-price {
    font-size: 20px;
  }

  .fare-rules h2 {
    margin-bottom: 12px !important;
  }

  .table-container {
    border-radius: 12px;
  }

  .fare-table thead th {
    padding: 11px 5px !important;

    font-size: 12px;

    line-height: 1.4;
  }

  .fare-table tbody th,
  .fare-table tbody td {
    padding: 14px 5px !important;

    font-size: 13px;
  }
}

/* =========================================
   SMALL MOBILE SCREENS
========================================= */

@media (max-width: 360px) {

  .routes-page {
    padding-left: 12px;
    padding-right: 12px;
  }

  .routes-heading h1 {
    font-size: 26px !important;
  }

  .fare-card {
    padding: 16px 12px;
  }

  .estimated-fare {
    padding: 12px 10px;
  }

  .estimate-label {
    font-size: 13px;
  }

  .estimate-price {
    font-size: 18px;
  }

  .fare-table thead th {
    font-size: 11px;
  }

  .fare-table tbody th,
  .fare-table tbody td {
    font-size: 12px;
  }
}

/* =========================================
   REDUCED MOTION
========================================= */

@media (prefers-reduced-motion: reduce) {

  .routes-back,
  .transport-button,
  .calculate-button,
  .select-wrapper select {
    transition: none;
  }
}
</style>