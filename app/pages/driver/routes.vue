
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

const pickupIcons = ['🏫', '🏢', '📚', '🍽️', '🚌']
</script>

<template>
  <main class="driver-routes">

    <!-- PAGE HEADER -->
    <header class="page-heading">
      <NuxtLink to="/driver/account" class="back-link">
        ← Back to Account
      </NuxtLink>

      <span class="eyebrow">DRIVER PORTAL</span>
      <h1>Routes & Fares</h1>
      <p>
        Check campus pickup points and estimated transportation
        fares before accepting your next trip.
      </p>
    </header>

    <!-- WELCOME BANNER -->
    <section class="hero">
      <div class="hero-content">
        <span class="hero-tag">CSU MOBILITY</span>
        <h2>Know your route.<br>Know your fare.</h2>
        <p>
          Everything you need to know about campus
          locations and transportation rates.
        </p>
      </div>

      <div class="hero-art" aria-hidden="true">
        <div class="hero-circle">
          🚐
        </div>
        <span class="hero-decoration">📍</span>
      </div>
    </section>

    <!-- FARE CALCULATOR -->
    <section class="section">
      <div class="section-heading">
        <div>
          <span class="eyebrow">TRIP INFORMATION</span>
          <h2>Fare calculator</h2>
          <p>Calculate an estimated fare between locations.</p>
        </div>
        <span class="heading-icon">📍</span>
      </div>

      <div class="calculator-card">
        <div class="location-fields">
          <div class="field">
            <label for="pickup">
              <span class="pickup-dot"></span>
              PICKUP LOCATION
            </label>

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
            <label for="destination">
              <span class="destination-dot"></span>
              DESTINATION
            </label>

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

        <div class="calculator-note">
          <span>ⓘ</span>
          Select two different locations to view estimated fares.
        </div>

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
              <h3>Available transport fares</h3>
            </div>
            <span class="available-badge">Calculated</span>
          </div>

          <div class="results-grid">
            <article
              v-for="fare in fares"
              :key="fare.transport"
              class="result-card"
            >
              <div class="result-icon">
                {{ fare.transport === 'Tricycle' ? '🛺' : '🚐' }}
              </div>

              <span class="result-name">{{ fare.transport }}</span>
              <span class="result-label">Estimated fare</span>

              <strong class="result-price">
                ₱{{ fare.fareMin }} – ₱{{ fare.fareMax }}
              </strong>

              <div class="result-time">
                <span>◷</span>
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
        <div>
          <span class="eyebrow">CAMPUS LOCATIONS</span>
          <h2>Pickup points</h2>
          <p>Available pickup locations around CSU.</p>
        </div>

        <span class="count-badge">
          {{ places?.length ?? 0 }} Locations
        </span>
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
          <div class="pickup-icon">
            {{ pickupIcons[index % pickupIcons.length] }}
          </div>

          <div class="pickup-info">
            <span class="pickup-number">
              LOCATION {{ String(index + 1).padStart(2, '0') }}
            </span>
            <h3>{{ place.name }}</h3>
            <p>{{ place.description || 'CSU pickup location' }}</p>
          </div>

          <span class="pickup-arrow">↗</span>
        </article>
      </div>
    </section>

    <!-- FARE RULES -->
    <section class="section">
      <div class="section-heading">
        <div>
          <span class="eyebrow">TRANSPORT RATES</span>
          <h2>Transportation fares</h2>
          <p>Review the current fare rules.</p>
        </div>
        <span class="heading-icon">💰</span>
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
          <div class="transport-header">
            <div class="transport-icon">
              {{ rule.transport === 'Tricycle' ? '🛺' : '🚐' }}
            </div>

            <div>
              <span class="transport-label">TRANSPORT TYPE</span>
              <h3>{{ rule.transport }}</h3>
            </div>
          </div>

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

          <div class="transport-footer">
            <span>✓</span>
            Official CSU Mobility fare rules
          </div>
        </article>
      </div>

      <div class="fare-notice">
        <span class="notice-icon">💡</span>
        <div>
          <strong>Important fare information</strong>
          <p>
            The displayed fares are estimates. The final fare
            should be agreed upon with the passenger.
          </p>
        </div>
      </div>
    </section>

    <!-- FOOTER -->
    <footer class="page-footer">
      <span>CSU MOBILITY</span>
      <p>Driver Portal · Routes and Fares</p>
    </footer>

  </main>
</template>

<style scoped>
.driver-routes {
  width: 100%;
  max-width: 1150px;
  margin: 0 auto;
  padding: 28px 24px 45px;
  box-sizing: border-box;
  color: #26372d;
}

.driver-routes * {
  box-sizing: border-box;
}

.page-heading {
  margin-bottom: 24px;
}

.back-link {
  display: inline-block;
  margin-bottom: 20px;
  color: #17643d;
  text-decoration: none;
  font-size: 14px;
  font-weight: 700;
}

.back-link:hover {
  text-decoration: underline;
}

.eyebrow {
  display: block;
  color: #23804b;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 1.5px;
}

.page-heading h1 {
  margin: 7px 0;
  font-size: clamp(27px, 4vw, 34px);
  color: #24372a;
}

.page-heading > p {
  margin: 0;
  color: #77847a;
  font-size: 14px;
  line-height: 1.6;
}

/* HERO */

.hero {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 240px;
  padding: 35px 40px;
  overflow: hidden;
  border-radius: 19px;
  background: linear-gradient(120deg, #124c30, #287c4c);
  color: white;
}

.hero-content {
  position: relative;
  z-index: 2;
  max-width: 570px;
}

.hero-tag {
  color: #c6e5d0;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 1.5px;
}

.hero h2 {
  margin: 15px 0 10px;
  color: white;
  font-size: clamp(29px, 4vw, 40px);
  line-height: 1.15;
}

.hero p {
  max-width: 450px;
  color: #e1eee5;
  font-size: 14px;
  line-height: 1.7;
}

.hero-art {
  position: absolute;
  right: 55px;
  display: grid;
  place-items: center;
  width: 190px;
  height: 190px;
  border-radius: 50%;
  background: #ffffff17;
}

.hero-circle {
  display: grid;
  place-items: center;
  width: 130px;
  height: 130px;
  border: 1px solid #ffffff55;
  border-radius: 50%;
  background: #ffffff17;
  font-size: 60px;
}

.hero-decoration {
  position: absolute;
  top: 15px;
  right: 15px;
  font-size: 25px;
}

/* SECTIONS */

.section {
  margin-top: 40px;
}

.section-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 17px;
}

.section-heading h2 {
  margin: 6px 0;
  color: #26372d;
  font-size: 23px;
}

.section-heading p {
  margin: 0;
  color: #7b877e;
  font-size: 13px;
  line-height: 1.5;
}

.heading-icon {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 45px;
  height: 45px;
  border-radius: 12px;
  background: #eaf4ec;
  font-size: 22px;
}

/* CALCULATOR */

.calculator-card {
  padding: 25px;
  border: 1px solid #e4eae4;
  border-radius: 16px;
  background: white;
  box-shadow: 0 5px 20px #193d270a;
}

.location-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}

.field {
  min-width: 0;
}

.field label {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  color: #536359;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: .7px;
}

.pickup-dot,
.destination-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
}

.pickup-dot {
  background: #25804a;
}

.destination-dot {
  background: #df9a3c;
}

.field select {
  display: block;
  width: 100%;
  min-width: 0;
  min-height: 50px;
  padding: 0 13px;
  border: 1px solid #dce5dd;
  border-radius: 9px;
  background: #fafcfb;
  color: #34453a;
  font: inherit;
  font-size: 14px;
  outline: none;
}

.field select:focus {
  border-color: #23804b;
  box-shadow: 0 0 0 3px #23804b19;
}

.calculator-note {
  margin-top: 19px;
  padding-top: 15px;
  border-top: 1px solid #edf0ed;
  color: #78857c;
  font-size: 12px;
}

.calculator-note span {
  color: #23804b;
  font-weight: 800;
}

/* RESULTS */

.results {
  margin-top: 25px;
}

.results-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 15px;
}

.results-heading h3 {
  margin: 5px 0;
  font-size: 19px;
}

.available-badge,
.count-badge {
  padding: 7px 12px;
  border-radius: 20px;
  background: #e6f3e9;
  color: #17643d;
  font-size: 11px;
  font-weight: 800;
}

.results-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
  gap: 13px;
}

.result-card {
  padding: 20px;
  border: 1px solid #e1eae2;
  border-radius: 13px;
  background: #ffffff;
}

.result-icon {
  margin-bottom: 9px;
  font-size: 27px;
}

.result-name {
  display: block;
  margin-bottom: 15px;
  font-weight: 800;
}

.result-label {
  color: #7b877e;
  font-size: 12px;
}

.result-price {
  display: block;
  margin: 7px 0 15px;
  color: #17643d;
  font-size: 25px;
  overflow-wrap: anywhere;
}

.result-time {
  padding-top: 12px;
  border-top: 1px solid #edf0ed;
  color: #78857c;
  font-size: 12px;
}

.fare-disclaimer {
  margin-top: 13px;
  color: #7b877e;
  font-size: 12px;
  line-height: 1.6;
}

/* PICKUP POINTS */

.pickup-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 13px;
}

.pickup-card {
  display: flex;
  align-items: center;
  gap: 13px;
  min-width: 0;
  padding: 16px;
  border: 1px solid #e5ebe5;
  border-radius: 13px;
  background: white;
  transition: transform .2s, border-color .2s;
}

.pickup-card:hover {
  transform: translateY(-2px);
  border-color: #a9cdb3;
}

.pickup-icon {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 46px;
  height: 46px;
  border-radius: 11px;
  background: #eaf4ec;
  font-size: 23px;
}

.pickup-info {
  flex: 1;
  min-width: 0;
}

.pickup-number {
  color: #849187;
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 1px;
}

.pickup-info h3 {
  margin: 5px 0;
  font-size: 14px;
  overflow-wrap: anywhere;
}

.pickup-info p {
  margin: 0;
  color: #839087;
  font-size: 11px;
  line-height: 1.5;
}

.pickup-arrow {
  color: #568466;
  font-size: 19px;
}

/* TRANSPORT FARE CARDS */

.transport-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
  gap: 15px;
}

.transport-card {
  min-width: 0;
  padding: 21px;
  border: 1px solid #e3eae3;
  border-radius: 15px;
  background: white;
  box-shadow: 0 4px 15px #193d2708;
}

.transport-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-bottom: 17px;
  border-bottom: 1px solid #edf0ed;
}

.transport-icon {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 53px;
  height: 53px;
  border-radius: 13px;
  background: #eaf4ec;
  font-size: 27px;
}

.transport-label {
  color: #87938a;
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 1px;
}

.transport-header h3 {
  margin: 5px 0 0;
  font-size: 19px;
}

.starting-fare {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 19px 0;
}

.starting-fare span,
.fare-detail span {
  color: #7b877e;
  font-size: 12px;
}

.starting-fare strong {
  color: #17643d;
  font-size: 27px;
}

.fare-detail {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 0;
  border-top: 1px solid #edf0ed;
}

.fare-detail strong {
  color: #344b3a;
  font-size: 12px;
}

.transport-footer {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 12px;
  padding-top: 13px;
  border-top: 1px solid #edf0ed;
  color: #7b897e;
  font-size: 10px;
}

.transport-footer span {
  color: #23804b;
  font-weight: 900;
}

/* NOTICE AND MESSAGES */

.fare-notice {
  display: flex;
  gap: 12px;
  margin-top: 17px;
  padding: 17px;
  border: 1px solid #eee5c7;
  border-radius: 12px;
  background: #fffdf3;
}

.notice-icon {
  font-size: 22px;
}

.fare-notice strong {
  color: #665c2b;
  font-size: 13px;
}

.fare-notice p {
  margin: 5px 0 0;
  color: #81784c;
  font-size: 12px;
  line-height: 1.6;
}

.error-message {
  margin-top: 14px;
  padding: 12px;
  border-radius: 9px;
  background: #fff0ee;
  color: #a32c24;
  font-size: 13px;
}

.info-message,
.empty-state {
  padding: 15px;
  border-radius: 10px;
  background: #edf5ef;
  color: #247247;
  font-size: 13px;
}

/* FOOTER */

.page-footer {
  margin-top: 45px;
  padding-top: 20px;
  border-top: 1px solid #e5ebe5;
  text-align: center;
}

.page-footer > span {
  color: #17643d;
  font-size: 11px;
  font-weight: 900;
  letter-spacing: 2px;
}

.page-footer p {
  margin: 6px 0;
  color: #87938a;
  font-size: 11px;
}

/* MOBILE */

@media (max-width: 650px) {
  .driver-routes {
    padding: 20px 15px 35px;
  }

  .hero {
    min-height: 220px;
    padding: 25px 20px;
  }

  .hero h2 {
    font-size: 30px;
  }

  .hero p {
    max-width: 240px;
    font-size: 12px;
  }

  .hero-art {
    right: -75px;
    opacity: .35;
  }

  .section {
    margin-top: 32px;
  }

  .section-heading h2 {
    font-size: 20px;
  }

  .location-fields {
    grid-template-columns: 1fr;
    gap: 15px;
  }

  .calculator-card {
    padding: 17px;
  }

  .pickup-grid {
    grid-template-columns: 1fr;
  }

  .results-heading {
    align-items: flex-start;
    flex-direction: column;
  }
}

@media (max-width: 380px) {
  .driver-routes {
    padding-left: 11px;
    padding-right: 11px;
  }

  .hero {
    padding: 22px 16px;
  }

  .hero h2 {
    font-size: 27px;
  }

  .calculator-card,
  .transport-card {
    padding: 14px;
  }
}
</style>
