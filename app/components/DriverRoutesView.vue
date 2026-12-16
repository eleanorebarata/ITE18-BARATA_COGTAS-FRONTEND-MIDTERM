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

const { data: places, pending: placesPending } = await useAsyncData(
  'routes-places',
  () => service.places(),
  { server: false }
)

const { data: rules, pending: rulesPending } = await useAsyncData(
  'routes-rules',
  () => service.rules(),
  { server: false }
)

const from = ref('')
const to = ref('')
const fares = ref<FareOption[]>([])
const error = ref('')
const calculating = ref(false)
const selectedFrom = computed(() => places.value?.find(p => p.id === from.value)?.name ?? '')
const selectedTo = computed(() => places.value?.find(p => p.id === to.value)?.name ?? '')
let requestId = 0
watch([from, to], async () => {
  const currentRequest = ++requestId
  fares.value = []
  error.value = ''
  calculating.value = false
  if (!from.value || !to.value) return
  if (from.value === to.value) {
    error.value = 'Choose two different places.'
    return
  }
  calculating.value = true
  try {
    const result = await service.fares(from.value, to.value)
    if (currentRequest === requestId) fares.value = result
  } catch (e) {
    if (currentRequest === requestId) error.value = toApiError(e).message
  } finally {
    if (currentRequest === requestId) calculating.value = false
  }
}, { flush: 'sync' })
onBeforeUnmount(() => { requestId++ })
</script>
<template>
  <main class="driver-routes">

    <!-- BACK BUTTON -->
      // <NuxtLink :to="backTo" class="routes-back">
  ← Back
</NuxtLink> 

    <!-- PAGE INTRODUCTION -->
    <section class="routes-hero">
    <p class="routes-eyebrow">{{ isDriver ? 'DRIVER WORKSPACE' : 'CAMPUS TRANSPORT' }}</p>

      <h1>Routes and fares</h1>

      <p>
        View campus pickup points, check estimated fares,
        and review the fare rates for each transport type.
      </p>
    </section>

    <!-- FARE CALCULATOR -->
    <section class="routes-section">

      <div class="routes-section-heading">
        <div>
          <p class="routes-eyebrow">FARE ESTIMATOR</p>
          <h2>Calculate your route</h2>
          <p>Select your pickup point and destination.</p>
        </div>
      </div>

      <div class="fare-calculator">

        <div class="fare-fields">

          <div class="fare-field">
            <label for="from">Pickup location</label>

            <select
              id="from"
              v-model="from"
              :disabled="placesPending"
            >
              <option value="">Choose pickup point</option>

              <option
                v-for="p in places ?? []"
                :key="p.id"
                :value="p.id"
                :disabled="p.id === to"
              >
                {{ p.name }}
              </option>
            </select>
          </div>

          <div class="fare-field">
            <label for="to">Destination</label>

            <select
              id="to"
              v-model="to"
              :disabled="placesPending"
            >
              <option value="">Choose destination</option>

              <option
                v-for="p in places ?? []"
                :key="p.id"
                :value="p.id"
                :disabled="p.id === from"
              >
                {{ p.name }}
              </option>
            </select>
          </div>

        </div>

        <p v-if="placesPending" class="routes-loading">
          Loading pickup locations...
        </p>

        <p v-if="error" class="routes-error" role="alert">
          {{ error }}
        </p>

        <p v-else-if="calculating" class="routes-loading">
          Calculating estimated fares...
        </p>

        <!-- ESTIMATED FARE RESULTS -->
        <div v-if="fares.length" class="fare-results">

          <div class="fare-result-heading">
            <div>
              <p class="routes-eyebrow">YOUR SELECTED ROUTE</p>
              <h3>{{ selectedFrom }} to {{ selectedTo }}</h3>
            </div>

            <span class="fare-result-status">Estimated</span>
          </div>

          <div class="fare-result-grid">

            <article
              v-for="f in fares"
              :key="f.transport"
              class="fare-result-card"
            >
              <p>{{ f.transport }}</p>

              <h3>
                ₱{{ f.fareMin }} – ₱{{ f.fareMax }}
              </h3>

              <span>Estimated trip time: {{ f.minutes }} min</span>
            </article>

          </div>

          <p class="fare-disclaimer">
            The final fare is agreed between the passenger
            and driver within the estimated range.
          </p>
          <NuxtLink v-if="!isDriver" to="/user/book" class="routes-back">
  Book a ride
</NuxtLink>

        </div>

        <div v-else-if="!error && !calculating" class="fare-placeholder">
          <p>Select two different locations to see their estimated fares.</p>
        </div>

      </div>
    </section>

    <!-- PICKUP LOCATIONS -->
    <section class="routes-section">

      <div class="routes-section-heading">
        <div>
          <p class="routes-eyebrow">CAMPUS LOCATIONS</p>
          <h2>Available pickup points</h2>
          <p>Locations currently registered in CSU Mobility.</p>
        </div>

        <span class="routes-count">
          {{ places?.length ?? 0 }} locations
        </span>
      </div>

      <div v-if="placesPending" class="routes-empty">
        Loading pickup locations...
      </div>

      <div v-else-if="places?.length" class="pickup-grid">

        <article
          v-for="p in places"
          :key="p.id"
          class="pickup-card"
        >
          <span class="pickup-line"></span>

          <h3>{{ p.name }}</h3>

          <p>{{ p.address || 'Caraga State University campus' }}</p>

        </article>

      </div>

      <div v-else class="routes-empty">
        No pickup locations available.
      </div>

    </section>

    <!-- FARE BREAKDOWN -->
    <section class="routes-section">

      <div class="routes-section-heading">
        <div>
          <p class="routes-eyebrow">TRANSPORT PRICING</p>
          <h2>How fares are calculated</h2>
          <p>Review the current transport fare rules.</p>
        </div>
      </div>

      <div class="fare-rules-card">

        <div v-if="rulesPending" class="routes-empty">
          Loading fare rules...
        </div>

        <div v-else-if="rules?.length" class="table-scroll">

          <table class="routes-table">

            <thead>
              <tr>
                <th>Transport</th>
                <th>Starting fare</th>
                <th>Added per km</th>
                <th>Fare range</th>
              </tr>
            </thead>

            <tbody>
              <tr v-for="r in rules" :key="r.transport">
                <td><strong>{{ r.transport }}</strong></td>
                <td>₱{{ r.baseFare }}</td>
                <td>₱{{ r.perKm }}</td>
                <td>Up to ₱{{ r.range }} more</td>
              </tr>
            </tbody>

          </table>

        </div>

        <div v-else class="routes-empty">
          No fare rules available.
        </div>

      </div>

      <p class="routes-footer-note">
        All fares are estimates based on straight-line distance.
        Actual fares are agreed upon by the passenger and driver.
      </p>

    </section>

  </main>
</template>

<style scoped>
.routes-back {
  display: inline-flex;
  align-items: center;
  margin-bottom: 22px;
  padding: 9px 16px;
  color: #17613d;
  background: #e8f3eb;
  border: 1px solid #d5e7da;
  border-radius: 9px;
  font-size: 13px;
  font-weight: 700;
  text-decoration: none;
  transition: background .2s ease;
}

.routes-back:hover {
  background: #d8ebdd;
}

.driver-routes {
  width: 100%;
  max-width: 1200px;
  margin: 0 auto;
  color: #1c3024;
}

/* PAGE INTRO */

.routes-hero {
  padding: 34px 38px;
  margin-bottom: 30px;
  border: 1px solid #dcebe0;
  border-radius: 20px;
  background: linear-gradient(115deg, #e6f2e9, #f8faf7);
}

.routes-eyebrow {
  margin: 0 0 8px;
  color: #17613d;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 1.2px;
}

.routes-hero h1 {
  margin: 0;
  font-size: clamp(27px, 4vw, 36px);
  font-weight: 800;
  color: #1c3928;
}

.routes-hero > p:last-child {
  max-width: 650px;
  margin: 12px 0 0;
  color: #728078;
  font-size: 14px;
  line-height: 1.7;
}

/* SECTIONS */

.routes-section {
  margin-bottom: 30px;
}

.routes-section-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 15px;
  margin-bottom: 17px;
}

.routes-section-heading h2 {
  margin: 0;
  font-size: 22px;
  font-weight: 800;
  color: #233b2c;
}

.routes-section-heading > div > p:last-child {
  margin: 6px 0 0;
  color: #829087;
  font-size: 13px;
}

/* FARE CALCULATOR */

.fare-calculator {
  padding: 26px;
  background: #fff;
  border: 1px solid #e2eae4;
  border-radius: 19px;
  box-shadow: 0 6px 22px rgba(25, 70, 42, .045);
}

.fare-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}

.fare-field label {
  margin-bottom: 8px;
  color: #3c5043;
  font-size: 13px;
  font-weight: 700;
}

.fare-field select {
  width: 100%;
  min-height: 52px;
  padding: 0 14px;
  border: 1px solid #dce5de;
  border-radius: 11px;
  background: #fafcfb;
  color: #293b30;
  font-size: 14px;
}

.fare-field select:focus {
  border-color: #17613d;
  outline: 2px solid rgba(23, 97, 61, .12);
}

.fare-results {
  margin-top: 25px;
  padding-top: 23px;
  border-top: 1px solid #edf1ed;
}

.fare-result-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 17px;
}

.fare-result-heading h3 {
  margin: 0;
  font-size: 17px;
  overflow-wrap: anywhere;
}

.fare-result-status {
  padding: 7px 12px;
  border-radius: 30px;
  background: #e8f3eb;
  color: #17613d;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}

.fare-result-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.fare-result-card {
  padding: 20px;
  border: 1px solid #dcebe0;
  border-radius: 14px;
  background: #f7faf7;
}

.fare-result-card p {
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  color: #496052;
}

.fare-result-card h3 {
  margin: 12px 0 7px;
  color: #17613d;
  font-size: clamp(20px, 3vw, 27px);
  font-weight: 800;
  overflow-wrap: anywhere;
}

.fare-result-card span {
  color: #829087;
  font-size: 12px;
}

.fare-disclaimer {
  margin: 17px 0 0;
  color: #78867d;
  font-size: 12px;
  line-height: 1.6;
}

.fare-placeholder {
  margin-top: 20px;
  padding: 18px;
  border-radius: 11px;
  background: #f5f8f5;
  color: #7b897f;
  font-size: 13px;
  text-align: center;
}

.fare-placeholder p {
  margin: 0;
}

/* PICKUP POINTS */

.routes-count {
  padding: 8px 13px;
  border-radius: 30px;
  background: #e8f3eb;
  color: #17613d;
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
}

.pickup-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 15px;
}

.pickup-card {
  min-width: 0;
  padding: 21px;
  border: 1px solid #e1e9e3;
  border-radius: 15px;
  background: #fff;
  box-shadow: 0 4px 15px rgba(25, 70, 42, .035);
  transition: transform .2s, box-shadow .2s;
}

.pickup-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 9px 22px rgba(25, 70, 42, .08);
}

.pickup-line {
  display: block;
  width: 35px;
  height: 4px;
  margin-bottom: 15px;
  border-radius: 10px;
  background: #17613d;
}

.pickup-card h3 {
  margin: 0;
  color: #263c2e;
  font-size: 15px;
  font-weight: 800;
  overflow-wrap: anywhere;
}

.pickup-card p {
  margin: 9px 0 0;
  color: #849087;
  font-size: 12px;
  line-height: 1.5;
}

/* FARE RULES */

.fare-rules-card {
  overflow: hidden;
  border: 1px solid #e1e9e3;
  border-radius: 16px;
  background: #fff;
  box-shadow: 0 5px 18px rgba(25, 70, 42, .04);
}

.table-scroll {
  width: 100%;
  overflow-x: auto;
}

.routes-table {
  width: 100%;
  min-width: 570px;
  border-collapse: collapse;
  box-shadow: none;
  border-radius: 0;
}

.routes-table th {
  padding: 16px;
  background: #f3f7f3;
  color: #526157;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: .5px;
  text-transform: uppercase;
  white-space: nowrap;
}

.routes-table td {
  padding: 17px 16px;
  color: #435348;
  font-size: 13px;
  border-bottom: 1px solid #edf1ed;
  white-space: nowrap;
}

.routes-table tr:last-child td {
  border-bottom: 0;
}

.routes-table td strong {
  color: #17613d;
}

.routes-footer-note {
  margin: 15px 0 0;
  color: #849087;
  font-size: 12px;
  line-height: 1.7;
}

/* STATES */

.routes-loading,
.routes-error,
.routes-empty {
  padding: 15px;
  margin-top: 15px;
  border-radius: 10px;
  font-size: 13px;
}

.routes-loading,
.routes-empty {
  background: #f3f7f3;
  color: #708076;
}

.routes-error {
  background: #fbeaea;
  color: #9b1c1c;
}

/* TABLET */

@media (max-width: 1000px) {
  .pickup-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

/* MOBILE */

@media (max-width: 767px) {
  .driver-routes {
    width: 100%;
  }

  .routes-hero {
    padding: 24px 20px;
    margin-bottom: 25px;
    border-radius: 16px;
  }

  .routes-hero h1 {
    font-size: 27px;
  }

  .routes-hero > p:last-child {
    font-size: 13px;
  }

  .routes-section {
    margin-bottom: 25px;
  }

  .routes-section-heading h2 {
    font-size: 19px;
  }

  .fare-calculator {
    padding: 18px;
    border-radius: 15px;
  }

  .fare-fields {
    grid-template-columns: 1fr;
    gap: 15px;
  }

  .fare-result-grid {
    grid-template-columns: 1fr;
  }

  .fare-result-card {
    padding: 18px;
  }

  .pickup-grid {
    grid-template-columns: 1fr;
    gap: 11px;
  }

  .pickup-card {
    padding: 17px;
  }

  .routes-count {
    font-size: 10px;
    padding: 7px 10px;
  }

  .routes-section-heading {
    align-items: flex-start;
  }
}
</style>
