
<script setup lang="ts">
import type { Place } from '~/types/api'
import { useTransportService } from '~/services/transport'

definePageMeta({ middleware: ['auth', 'role'], role: 'passenger' })

const auth = useAuthStore()
const service = useTransportService()

const first = computed(() =>
  (auth.user?.name ?? '').split(' ')[0] || 'there'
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
  <div>
    <!-- WELCOME SECTION -->
    <section class="hero">
      <div class="inner">
        <p class="eyebrow">Good day</p>
        <h1>Welcome, {{ first }}</h1>
        <p>
          Explore campus places, transportation routes, and estimated fares.
          Use the Booking tab when you are ready to request a ride.
        </p>
      </div>
    </section>

    <main class="page">

      <!-- CAMPUS MAP -->
      <section class="map-section">

        <div class="section-head">
          <div>
            <p class="eyebrow">Campus navigation</p>
            <h2>Routes and Location Map</h2>
          </div>
        </div>

        <p class="meta map-description">
          Pan and zoom the map. Tap a marker to see the place name.
        </p>

        <p v-if="pending">Loading map...</p>

        <ClientOnly>
          <BookingMapPicker
            v-if="data"
            :places="data.places"
            :pickup-id="null"
            :destination-id="null"
            @select="() => {}"
          />

          <template #fallback>
            <p>Loading map...</p>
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
              <AppIcon name="pin" :size="23" />
            </span>

            <span class="pickup-info">
              <strong>{{ place.name }}</strong>
              <span>{{ pickupDescription(place) }}</span>
            </span>

            <span class="pickup-chevron">
              <AppIcon name="chevron" :size="19" />
            </span>

          </NuxtLink>

        </div>

        <div v-else class="pickup-empty">
          No pickup points available yet.
        </div>

      </section>

    </main>
  </div>
</template>

<style scoped>
/* MAP SECTION */
.map-section {
  width: 100%;
  margin-bottom: 32px;
}

.map-description {
  margin: 8px 0 12px;
}

/* PICKUP POINTS */
.pickup-section {
  width: 100%;
  margin-top: 28px;
  margin-bottom: 30px;
}

.pickup-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.pickup-heading h2 {
  margin: 0;
  font-size: 21px;
  font-weight: 800;
  color: #24372d;
}

.see-all {
  color: #17613d;
  font-size: 15px;
  font-weight: 700;
  text-decoration: none;
}

.see-all:hover {
  text-decoration: underline;
}

/* WHITE LIST CONTAINER */
.pickup-list {
  width: 100%;
  background: #ffffff;
  border: 1px solid #e6ebe7;
  border-radius: 17px;
  overflow: hidden;
  box-shadow: 0 5px 18px rgba(27, 65, 44, 0.04);
}

/* INDIVIDUAL PICKUP POINT */
.pickup-item {
  display: flex;
  align-items: center;
  gap: 17px;
  width: 100%;
  min-height: 99px;
  padding: 17px 20px;

  color: inherit;
  text-decoration: none;
  background: #ffffff;

  transition: background 0.2s ease;
}

.pickup-item:not(:last-child) {
  border-bottom: 1px solid #e5eae6;
}

.pickup-item:hover {
  background: #f7faf8;
}

/* GREEN LOCATION ICON */
.pickup-icon {
  width: 54px;
  height: 54px;
  min-width: 54px;

  display: flex;
  align-items: center;
  justify-content: center;

  background: #e6f3ec;
  color: #17613d;
  border-radius: 14px;
}

/* PLACE NAME AND DESCRIPTION */
.pickup-info {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  gap: 5px;
}

.pickup-info strong {
  color: #26382e;
  font-size: 17px;
  font-weight: 750;
}

.pickup-info > span {
  color: #849087;
  font-size: 14px;
  line-height: 1.5;
}

/* RIGHT CHEVRON */
.pickup-chevron {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #7c8981;
  flex-shrink: 0;
}

/* EMPTY STATE */
.pickup-empty {
  padding: 28px 18px;
  text-align: center;
  color: #89948d;
  background: #ffffff;
  border: 1px solid #e6ebe7;
  border-radius: 17px;
}

/* MOBILE */
@media (max-width: 600px) {
  .pickup-heading h2 {
    font-size: 20px;
  }

  .pickup-item {
    min-height: 99px;
    padding: 16px;
    gap: 14px;
  }

  .pickup-icon {
    width: 52px;
    height: 52px;
    min-width: 52px;
  }

  .pickup-info strong {
    font-size: 16px;
  }

  .pickup-info > span {
    font-size: 14px;
  }
}
</style>
