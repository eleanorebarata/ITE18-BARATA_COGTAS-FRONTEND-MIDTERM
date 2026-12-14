
<script setup lang="ts">
import type { FareOption } from '~/types/api'
import { useTransportService } from '~/services/transport'

definePageMeta({
  middleware: ['auth', 'role'],
  role: 'driver'
})

const service = useTransportService()

const { data: places, pending: placesLoading } = await useAsyncData(
  'driver-routes-places',
  () => service.places(),
  { server: false }
)

const { data: rules, pending: rulesLoading } = await useAsyncData(
  'driver-routes-rules',
  () => service.rules(),
  { server: false }
)

const from = ref('')
const to = ref('')
const fares = ref<FareOption[]>([])
const error = ref('')
const calculating = ref(false)

let requestNumber = 0

async function calculateFare() {
  const currentRequest = ++requestNumber

  fares.value = []
  error.value = ''

  if (!from.value || !to.value) return

  if (from.value === to.value) {
    error.value = 'Please choose two different locations.'
    return
  }

  calculating.value = true

  try {
    const result = await service.fares(from.value, to.value)

    if (currentRequest === requestNumber) {
      fares.value = result
    }
  } catch (e) {
    if (currentRequest === requestNumber) {
      error.value = toApiError(e).message
    }
  } finally {
    if (currentRequest === requestNumber) {
      calculating.value = false
    }
  }
}

watch([from, to], calculateFare)
</script>

<template>
  <main class="driver-routes">

    <!-- PAGE HEADER -->
    <header class="page-heading">
      <NuxtLink to="/driver/account" class="back-link">
        ← Back to Account
      </NuxtLink>

      <section class="hero">
        <div class="hero-content">
          <span class="hero-tag">CSU MOBILITY · DRIVER PORTAL</span>
          <h1>Routes and Fares</h1>
          <p>
            View campus pickup locations and check estimated
            transportation fares for your trips.
          </p>
        </div>
      </section>
    </header>

    <!-- FARE CALCULATOR -->
    <section class="section">
      <div class="section-heading">
        <span class="eyebrow">TRIP INFORMATION</span>
        <h2>Fare Calculator</h2>
        <p>Calculate an estimated fare between two locations.</p>
      </div>

      <div class="calculator-card">

        <div class="location-fields">
          <div class="field">
            <label for="pickup">PICKUP LOCATION</label>

            <select id="pickup" v-model="from">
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

          <div class="field">
            <label for="destination">DESTINATION</label>

            <select id="destination" v-model="to">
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

        <p class="calculator-note">
          Select two different locations to view estimated fares.
        </p>

        <p v-if="placesLoading" class="info-message">
          Loading pickup locations...
        </p>

        <p v-if="error" class="error-message" role="alert">
          {{ error }}
        </p>

        <p v-if="calculating" class="info-message" role="status">
          Calculating fare...
        </p>

        <!-- FARE RESULTS -->
        <div v-if="fares.length" class="results">
          <div class="results-heading">
            <div>
              <span class="eyebrow">YOUR ESTIMATE</span>
              <h3>Available Transportation Fares</h3>
            </div>
            <span class="available-badge">Calculated</span>
          </div>

          <div class="results-grid">
            <article
              v-for="fare in fares"
              :key="fare.transport"
              class="result-card"
            >
              <span class="result-name">{{ fare.transport }}</span>
              <span class="result-label">Estimated fare</span>

              <strong class="result-price">
                ₱{{ fare.fareMin }} – ₱{{ fare.fareMax }}
              </strong>

              <div class="result-time">
                Approximately {{ fare.minutes }} minutes
              </div>
            </article>
          </div>

          <p class="fare-disclaimer">
            Fares are estimates based on straight-line distance.
            The final fare is agreed with the passenger within
            the displayed range.
          </p>
        </div>

      </div>
    </section>

    <!-- PICKUP POINTS -->
    <section class="section">
      <div class="section-heading">
        <span class="eyebrow">CAMPUS LOCATIONS</span>
        <h2>Pickup Points</h2>
        <p>Available pickup locations around CSU.</p>
      </div>

      <div v-if="placesLoading" class="empty-state">
        Loading pickup points...
      </div>

      <div v-else-if="!places?.length" class="empty-state">
        No pickup locations available.
      </div>

      <div v-else class="pickup-grid">
        <article
          v-for="(place, index) in places"
          :key="place.id"
          class="pickup-card"
        >
          <span class="pickup-number">
            LOCATION {{ String(index + 1).padStart(2, '0') }}
          </span>

          <h3>{{ place.name }}</h3>

          <p>
            {{ place.description || 'CSU pickup location' }}
          </p>
        </article>
      </div>
    </section>

    <!-- TRANSPORTATION FARE RULES -->
    <section class="section">
      <div class="section-heading">
        <span class="eyebrow">TRANSPORT RATES</span>
        <h2>Transportation Fares</h2>
        <p>Review the current transportation fare rules.</p>
      </div>

      <div v-if="rulesLoading" class="empty-state">
        Loading fare rules...
      </div>

      <div v-else-if="!rules?.length" class="empty-state">
        No fare rules available.
      </div>

      <div v-else class="transport-grid">
        <article
          v-for="rule in rules"
          :key="rule.transport"
          class="transport-card"
        >
          <span class="transport-label">TRANSPORT TYPE</span>
          <h3>{{ rule.transport }}</h3>

          <div class="starting-fare">
            <span>Starting fare</span>
            <strong>₱{{ rule.baseFare }}</strong>
          </div>

          <div class="fare-detail">
            <span>Added per kilometer</span>
            <strong>₱{{ rule.perKm }}</strong>
          </div>

          <div class="fare-detail">
            <span>Additional fare range</span>
            <strong>Up to ₱{{ rule.range }}</strong>
          </div>

          <p class="transport-footer">
            Official CSU Mobility fare rules
          </p>
        </article>
      </div>

      <div class="fare-notice">
        <strong>Important Fare Information</strong>
        <p>
          Displayed fares are estimates. The final fare
          should be agreed upon with the passenger.
        </p>
      </div>
    </section>

    <!-- FOOTER -->
    <footer class="page-footer">
      <strong>CSU MOBILITY</strong>
      <p>Driver Portal · Routes and Fares</p>
    </footer>

  </main>
</template>


<style scoped>
.driver-routes {
  width: 100%;
  max-width: 1250px;
  margin: 0 auto;
  padding: 30px 28px 50px;
  color: #26372d;
  box-sizing: border-box;
}

.driver-routes * {
  box-sizing: border-box;
}

/* PAGE HEADER */

.page-heading {
  margin-bottom: 32px;
}

.back-link {
  display: inline-flex;
  margin-bottom: 20px;
  color: #17613d;
  font-size: 14px;
  font-weight: 700;
  text-decoration: none;
}

.back-link:hover {
  text-decoration: underline;
}

/* GREEN HERO */

.hero {
  padding: 42px;
  border-radius: 18px;
  background: linear-gradient(120deg, #17613d, #10472e);
  color: white;
  box-shadow: 0 8px 24px rgba(23, 97, 61, .12);
}

.hero-content {
  max-width: 650px;
}

.hero-tag {
  color: #c9e5d3;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 1.5px;
}

.hero h1 {
  margin: 13px 0;
  color: white;
  font-size: clamp(28px, 4vw, 38px);
  font-weight: 800;
}

.hero p {
  margin: 0;
  color: #e1eee5;
  font-size: 14px;
  line-height: 1.7;
}

/* SECTIONS */

.section {
  margin-top: 38px;
}

.section-heading {
  margin-bottom: 18px;
}

.eyebrow {
  color: #17613d;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 1.4px;
}

.section-heading h2 {
  margin: 7px 0;
  color: #20392b;
  font-size: 23px;
  font-weight: 800;
}

.section-heading p {
  margin: 0;
  color: #7b877e;
  font-size: 13px;
  line-height: 1.6;
}

/* FARE CALCULATOR */

.calculator-card {
  padding: 28px;
  border: 1px solid #e3ebe4;
  border-radius: 18px;
  background: white;
  box-shadow: 0 5px 20px rgba(25, 60, 40, .05);
}

.location-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.field {
  min-width: 0;
}

.field label {
  display: block;
  margin-bottom: 10px;
  color: #526358;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: .7px;
}

.field select {
  width: 100%;
  min-height: 52px;
  padding: 0 14px;
  border: 1px solid #dce6de;
  border-radius: 10px;
  background: #f9fbf9;
  color: #34453a;
  font: inherit;
  font-size: 14px;
}

.field select:focus {
  outline: 2px solid #17613d;
  outline-offset: 2px;
}

.calculator-note {
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid #edf1ed;
  color: #7b877e;
  font-size: 12px;
}

/* FARE RESULTS */

.results {
  margin-top: 28px;
}

.results-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 18px;
}

.results-heading h3 {
  margin: 6px 0;
  font-size: 19px;
  color: #26372d;
}

.available-badge {
  padding: 8px 13px;
  border-radius: 20px;
  background: #e6f3e9;
  color: #17613d;
  font-size: 11px;
  font-weight: 800;
}

.results-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
  gap: 16px;
}

.result-card {
  padding: 24px;
  border: 1px solid #e0eae2;
  border-radius: 15px;
  background: #f8faf8;
}

.result-name {
  display: block;
  margin-bottom: 18px;
  color: #17613d;
  font-size: 19px;
  font-weight: 800;
}

.result-label {
  color: #7b877e;
  font-size: 12px;
}

.result-price {
  display: block;
  margin: 9px 0 16px;
  color: #17613d;
  font-size: 27px;
  font-weight: 800;
  overflow-wrap: anywhere;
}

.result-time {
  padding-top: 13px;
  border-top: 1px solid #e5ebe6;
  color: #78857c;
  font-size: 12px;
}

.fare-disclaimer {
  margin-top: 16px;
  color: #7b877e;
  font-size: 12px;
  line-height: 1.7;
}

/* PICKUP POINTS */

.pickup-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 17px;
}

.pickup-card {
  min-width: 0;
  padding: 23px;
  border: 1px solid #e3eae3;
  border-radius: 15px;
  background: white;
  transition: border-color .2s, box-shadow .2s;
}

.pickup-card:hover {
  border-color: #9bc6a8;
  box-shadow: 0 7px 20px rgba(23, 97, 61, .07);
}

.pickup-number {
  color: #17613d;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 1px;
}

.pickup-card h3 {
  margin: 12px 0 7px;
  color: #26372d;
  font-size: 17px;
  overflow-wrap: anywhere;
}

.pickup-card p {
  margin: 0;
  color: #839087;
  font-size: 12px;
  line-height: 1.7;
}

/* TRANSPORTATION FARES */

.transport-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
  gap: 17px;
}

.transport-card {
  min-width: 0;
  padding: 25px;
  border: 1px solid #e1eae2;
  border-radius: 16px;
  background: white;
  box-shadow: 0 5px 18px rgba(25, 60, 40, .04);
}

.transport-label {
  color: #17613d;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 1px;
}

.transport-card h3 {
  margin: 10px 0 18px;
  color: #26372d;
  font-size: 21px;
}

.starting-fare {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 19px 0;
  border-top: 1px solid #edf0ed;
}

.starting-fare span,
.fare-detail span {
  color: #7b877e;
  font-size: 12px;
}

.starting-fare strong {
  color: #17613d;
  font-size: 27px;
  font-weight: 800;
}

.fare-detail {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 0;
  border-top: 1px solid #edf0ed;
}

.fare-detail strong {
  color: #344b3a;
  font-size: 12px;
}

.transport-footer {
  margin: 12px 0 0;
  padding-top: 14px;
  border-top: 1px solid #edf0ed;
  color: #7b897e;
  font-size: 11px;
}

/* IMPORTANT FARE NOTICE */

.fare-notice {
  margin-top: 18px;
  padding: 20px;
  border: 1px solid #dce9df;
  border-radius: 13px;
  background: #f2f7f3;
}

.fare-notice strong {
  color: #17613d;
  font-size: 13px;
}

.fare-notice p {
  margin: 8px 0 0;
  color: #78857c;
  font-size: 12px;
  line-height: 1.7;
}

/* MESSAGES */

.error-message {
  margin-top: 14px;
  padding: 13px;
  border-radius: 10px;
  background: #fff0ee;
  color: #a32c24;
  font-size: 13px;
}

.info-message,
.empty-state {
  padding: 17px;
  border-radius: 12px;
  background: #edf5ef;
  color: #247247;
  font-size: 13px;
}

/* FOOTER */

.page-footer {
  margin-top: 48px;
  padding-top: 22px;
  border-top: 1px solid #e3eae3;
  text-align: center;
}

.page-footer strong {
  color: #17613d;
  font-size: 11px;
  letter-spacing: 2px;
}

.page-footer p {
  margin: 6px 0;
  color: #87938a;
  font-size: 11px;
}

/* TABLET AND MOBILE */

@media (max-width: 767px) {
  .driver-routes {
    padding: 20px 16px 35px;
  }

  .hero {
    padding: 29px 23px;
    border-radius: 15px;
  }

  .hero h1 {
    font-size: 28px;
  }

  .hero p {
    font-size: 13px;
  }

  .section {
    margin-top: 30px;
  }

  .section-heading h2 {
    font-size: 20px;
  }

  .location-fields {
    grid-template-columns: 1fr;
    gap: 16px;
  }

  .calculator-card {
    padding: 19px;
  }

  .pickup-grid {
    grid-template-columns: 1fr;
  }

  .results-heading {
    align-items: flex-start;
  }

  .transport-card {
    padding: 20px;
  }
}

@media (max-width: 380px) {
  .driver-routes {
    padding-left: 12px;
    padding-right: 12px;
  }

  .hero {
    padding: 24px 18px;
  }

  .calculator-card {
    padding: 15px;
  }

  .result-price {
    font-size: 23px;
  }
}
</style>
