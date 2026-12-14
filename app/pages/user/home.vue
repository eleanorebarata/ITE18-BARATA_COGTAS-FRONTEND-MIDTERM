<script setup lang="ts">
import type { Place } from '~/types/api'
import { useTransportService } from '~/services/transport'

definePageMeta({
  middleware: ['auth', 'role'],
  role: 'passenger'
})

const auth = useAuthStore()
const service = useTransportService()

const first = computed(() =>
  (auth.user?.name ?? '').split(' ')[0] || 'there'
)

const currentDate = computed(() =>
  new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'Asia/Manila'
  }).format(new Date())
)

const { data, pending } = await useAsyncData(
  'home-data',
  async () => {
    const places = await service.places()
    return { places }
  },
  { server: false }
)

const pickupDescription = (place: Place) =>
  place.address ?? 'CSU Main Campus'
</script>

<template>
  <main class="page passenger-home">

    <!-- WELCOME CARD -->
    <section class="hero welcome-card">
      <div class="inner welcome-inner">

        <p class="welcome-role">
          CSU MOBILITY · PASSENGER
        </p>

        <h1>Good day, {{ first }}!</h1>

        <p class="welcome-description">
          Explore campus places, transportation routes,
          and estimated fares.
        </p>

        <p class="welcome-date">
          {{ currentDate }}
        </p>

      </div>
    </section>

    <!-- CAMPUS NAVIGATION CARD -->
    <section class="map-section">

      <div class="map-heading">

        <p class="section-eyebrow">
          Campus navigation
        </p>

        <h2>Routes and Location Map</h2>

        <p class="map-description">
          Pan and zoom the map. Tap a marker to see
          the place name.
        </p>

      </div>

      <div v-if="pending" class="map-loading">
        Loading map...
      </div>

      <ClientOnly>

        <div v-if="data && !pending" class="home-map">

          <BookingMapPicker
            :places="data.places"
            :pickup-id="null"
            :destination-id="null"
            @select="() => {}"
          />

        </div>

        <template #fallback>
          <div v-if="!pending" class="map-loading">
            Loading map...
          </div>
        </template>

      </ClientOnly>

    </section>

    <!-- PICKUP POINTS -->
    <section class="pickup-section">

      <div class="pickup-heading">

        <h2>Pickup points</h2>

        <NuxtLink
          to="/user/places"
          class="see-all"
        >
          See all
        </NuxtLink>

      </div>

      <div v-if="pending" class="pickup-empty">
        Loading pickup points...
      </div>

      <div
        v-else-if="data?.places?.length"
        class="pickup-list"
      >

        <NuxtLink
          v-for="place in data.places.slice(0, 3)"
          :key="place.id"
          to="/user/places"
          class="pickup-item"
        >

          <span class="pickup-icon">
            <AppIcon name="pin" :size="24" />
          </span>

          <span class="pickup-info">

            <strong>
              {{ place.name }}
            </strong>

            <span>
              {{ pickupDescription(place) }}
            </span>

          </span>

          <span class="pickup-chevron">
            <AppIcon name="chevron" :size="20" />
          </span>

        </NuxtLink>

      </div>

      <div v-else class="pickup-empty">
        No pickup points available yet.
      </div>

    </section>

  </main>
</template>

<style scoped>
/* ========================================
   HOME PAGE CONTAINER
======================================== */

.passenger-home.page {
  width: 100%;
  min-width: 0;
  margin: 0 auto;
  box-sizing: border-box;
}


/* ========================================
   WELCOME CARD
======================================== */

.passenger-home .welcome-card {
  display: flex;
  align-items: center;

  width: 100%;
  min-height: 210px;
  max-width: none;

  margin: 0 0 30px;
  padding: 28px 30px;

  box-sizing: border-box;
  border-radius: 17px;
  overflow: hidden;

  background-size: cover;
  background-position: center;

  color: #ffffff;

  box-shadow: 0 5px 18px rgba(23, 97, 61, 0.06);
}

.passenger-home .welcome-inner {
  width: 100%;
  max-width: none;

  margin: 0;
  padding: 0;

  box-sizing: border-box;
}

.welcome-card .welcome-role {
  margin: 0 0 12px;

  color: #efd477;

  font-size: 12px;
  font-weight: 750;
  line-height: 1.5;
  letter-spacing: 1.5px;
}

.welcome-card h1 {
  margin: 0 0 10px;

  color: #ffffff;

  font-size: 34px;
  font-weight: 800;
  line-height: 1.2;
  letter-spacing: -1px;
}

.welcome-card .welcome-description {
  max-width: 760px;

  margin: 0;

  color: #edf5ef;

  font-size: 15px;
  font-weight: 400;
  line-height: 1.65;
}

.welcome-card .welcome-date {
  margin: 18px 0 0;

  color: #efd477;

  font-size: 14px;
  font-weight: 600;
  line-height: 1.5;
}


/* ========================================
   CAMPUS NAVIGATION CARD
   Entire section inside one white card
======================================== */

.map-section {
  width: 100%;
  min-width: 0;

  margin: 0;
  padding: 24px;

  box-sizing: border-box;

  background: #ffffff;

  border: 1px solid #e9eee9;
  border-radius: 22px;

  box-shadow: 0 6px 22px rgba(32, 54, 42, 0.06);
}

.map-heading {
  margin: 0 0 16px;
}

.section-eyebrow {
  margin: 0 0 6px;

  color: #17613d;

  font-size: 11px;
  font-weight: 750;
  line-height: 1.5;
  letter-spacing: 1.3px;

  text-transform: uppercase;
}

.map-heading h2,
.pickup-heading h2 {
  margin: 0;

  color: #20362a;

  font-size: 22px;
  font-weight: 800;
  line-height: 1.3;
  letter-spacing: -0.5px;
}

.map-description {
  margin: 8px 0 0;

  color: #78837c;

  font-size: 14px;
  line-height: 1.6;
}


/* ========================================
   CAMPUS MAP
======================================== */

.home-map {
  width: 100%;
  min-width: 0;

  position: relative;
  isolation: isolate;

  box-sizing: border-box;
}

.home-map :deep(.leaflet-container) {
  width: 100% !important;
  height: 340px !important;

  box-sizing: border-box;

  border: none !important;
  border-radius: 14px !important;

  box-shadow: none !important;

  overflow: hidden;

  z-index: 1;
}


/* Map instructions inside the white card */

.home-map :deep(.meta) {
  margin: 12px 0 0 !important;
  padding: 0;

  color: #78837c;

  font-size: 12px;
  line-height: 1.6;

  background: transparent;
  border: none;
  box-shadow: none;
}


/* Map zoom controls */

.home-map :deep(.leaflet-control-zoom) {
  border: 1px solid #dce4dd;
  border-radius: 8px;

  overflow: hidden;

  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.home-map :deep(.leaflet-control-zoom a) {
  color: #20362a;
  background: #ffffff;
}

.home-map :deep(.leaflet-control-zoom a:hover) {
  background: #f1f6f2;
}


/* Map attribution */

.home-map :deep(.leaflet-control-attribution) {
  font-size: 10px;
}


/* Use map button */

.home-map :deep(button) {
  color: #17613d;

  font-size: 12px;
  font-weight: 650;
}


/* Map loading state */

.map-loading {
  min-height: 340px;

  display: flex;
  align-items: center;
  justify-content: center;

  box-sizing: border-box;

  background: #e8eee9;
  color: #78837c;

  border-radius: 14px;

  font-size: 14px;
}


/* ========================================
   PICKUP POINTS SECTION
======================================== */

.pickup-section {
  width: 100%;

  margin-top: 36px;
  margin-bottom: 12px;
}

.pickup-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;

  gap: 12px;
  margin-bottom: 16px;
}

.see-all {
  color: #17613d;

  font-size: 14px;
  font-weight: 700;
  text-decoration: none;

  white-space: nowrap;
}

.see-all:hover {
  text-decoration: underline;
}


/* ========================================
   PICKUP POINT CARDS
======================================== */

.pickup-list {
  display: flex;
  flex-direction: column;

  width: 100%;
  gap: 10px;

  background: transparent;
  border: none;
  border-radius: 0;
  box-shadow: none;

  overflow: visible;
}

.pickup-item {
  display: flex;
  align-items: center;

  width: 100%;
  min-height: 88px;

  gap: 16px;
  padding: 14px 18px;

  box-sizing: border-box;

  color: inherit;
  text-decoration: none;

  background: #ffffff;
  border: 1px solid #e5ebe6;
  border-radius: 15px;

  box-shadow: 0 3px 10px rgba(27, 65, 44, 0.035);

  transition:
    background 0.2s ease,
    border-color 0.2s ease,
    box-shadow 0.2s ease;
}

.pickup-item:hover {
  background: #f9fcfa;
  border-color: #cbded1;

  box-shadow: 0 4px 14px rgba(27, 65, 44, 0.07);
}

.pickup-item:focus-visible {
  outline: 2px solid #17613d;
  outline-offset: 3px;
}


/* ========================================
   PICKUP POINT ICON
======================================== */

.pickup-icon {
  display: flex;
  align-items: center;
  justify-content: center;

  width: 50px;
  height: 50px;
  min-width: 50px;

  flex-shrink: 0;

  background: #e4f2e9;
  color: #17613d;

  border-radius: 12px;
}


/* ========================================
   PICKUP POINT INFORMATION
======================================== */

.pickup-info {
  display: flex;
  flex-direction: column;

  flex: 1;
  min-width: 0;

  gap: 5px;
}

.pickup-info strong {
  color: #20362a;

  font-size: 16px;
  font-weight: 750;
  line-height: 1.4;
}

.pickup-info > span {
  color: #78837c;

  font-size: 13px;
  font-weight: 400;
  line-height: 1.5;
}

.pickup-chevron {
  display: flex;
  align-items: center;
  justify-content: center;

  color: #78837c;

  flex-shrink: 0;
}

.pickup-empty {
  padding: 28px 18px;

  text-align: center;

  color: #89948d;
  background: #ffffff;

  border: 1px solid #e5ebe6;
  border-radius: 15px;
}


/* ========================================
   DESKTOP
======================================== */

@media (min-width: 1024px) {

  .passenger-home.page {
    padding-top: 22px !important;
    padding-bottom: 32px !important;
  }

  .passenger-home .welcome-card {
    min-height: 210px;

    padding: 30px 32px;
    margin-bottom: 32px;
  }

  .welcome-card h1 {
    font-size: 34px;
  }

  .map-section {
    padding: 24px;
    border-radius: 22px;
  }

  .home-map :deep(.leaflet-container) {
    height: 340px !important;
    border-radius: 14px !important;
  }

  .pickup-section {
    margin-top: 36px;
  }

  .pickup-item {
    min-height: 88px;
  }

}


/* ========================================
   TABLET / IPAD
======================================== */

@media (min-width: 768px) and (max-width: 1023px) {

  .passenger-home.page {
    padding: 20px !important;
  }

  .passenger-home .welcome-card {
    min-height: 200px;

    padding: 24px;
    margin-bottom: 28px;
  }

  .welcome-card h1 {
    font-size: 29px;
  }

  .welcome-card .welcome-description {
    font-size: 14px;
  }

  .map-section {
    padding: 20px;
    border-radius: 20px;
  }

  .home-map :deep(.leaflet-container) {
    height: 340px !important;
    border-radius: 13px !important;
  }

  .pickup-section {
    margin-top: 28px;
  }

  .pickup-item {
    min-height: 84px;
    padding: 14px 16px;
  }

}


/* ========================================
   MOBILE
======================================== */

@media (max-width: 767px) {

  .passenger-home.page {
    width: 100%;
    max-width: none;

    margin: 0 auto;

    padding: 14px 16px 24px !important;

    box-sizing: border-box;
  }

  .passenger-home .welcome-card {
    min-height: 210px;

    padding: 24px 20px;
    margin-bottom: 28px;

    border-radius: 17px;
  }

  .welcome-card .welcome-role {
    font-size: 10px;
    letter-spacing: 1.1px;
    margin-bottom: 10px;
  }

  .welcome-card h1 {
    font-size: 27px;
    letter-spacing: -0.7px;
    margin-bottom: 10px;
  }

  .welcome-card .welcome-description {
    font-size: 14px;
    line-height: 1.6;
  }

  .welcome-card .welcome-date {
    margin-top: 16px;
    font-size: 12px;
  }

  .map-section {
    padding: 14px;
    border-radius: 18px;

    box-shadow: 0 4px 16px rgba(32, 54, 42, 0.05);
  }

  .map-heading {
    margin-bottom: 14px;
  }

  .section-eyebrow {
    font-size: 10px;
    letter-spacing: 1.2px;
  }

  .map-heading h2,
  .pickup-heading h2 {
    font-size: 21px;
  }

  .map-description {
    font-size: 13px;
    line-height: 1.6;
  }

  .home-map :deep(.leaflet-container) {
    height: 340px !important;
    border-radius: 12px !important;
  }

  .home-map :deep(.meta) {
    font-size: 11px;
    margin-top: 10px !important;
  }

  .map-loading {
    border-radius: 12px;
  }

  .pickup-section {
    margin-top: 28px;
  }

  .pickup-heading {
    margin-bottom: 14px;
  }

  .pickup-list {
    gap: 10px;
  }

  .pickup-item {
    min-height: 88px;

    padding: 14px;
    gap: 12px;

    border-radius: 14px;
  }

  .pickup-icon {
    width: 46px;
    height: 46px;
    min-width: 46px;

    border-radius: 11px;
  }

  .pickup-info strong {
    font-size: 15px;
  }

  .pickup-info > span {
    font-size: 12px;
  }

  .see-all {
    font-size: 13px;
  }

}


/* ========================================
   SMALL MOBILE
======================================== */

@media (max-width: 380px) {

  .passenger-home .welcome-card {
    padding: 22px 17px;
  }

  .welcome-card h1 {
    font-size: 25px;
  }

  .map-section {
    padding: 12px;
  }

  .map-heading h2 {
    font-size: 19px;
  }

  .pickup-item {
    gap: 10px;
    padding: 12px;
  }

}
</style>