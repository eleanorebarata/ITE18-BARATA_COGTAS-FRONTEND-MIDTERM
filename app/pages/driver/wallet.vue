
<script setup lang="ts">
import { useDriverService } from '~/services/driver'
import type { Booking } from '~/types/api'

definePageMeta({
  middleware: ['auth', 'role'],
  role: 'driver'
})

const service = useDriverService()

interface EarningsBooking extends Booking {
  completedAt?: string
  actualFare?: number
}

const {
  data: bookings,
  pending,
  error
} = await useAsyncData(
  'driver-wallet-earnings',
  () => service.bookings(),
  { server: false }
)

const peso = (amount: number) =>
  `₱${amount.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`

// Completed rides with actual fares
const completedRides = computed(() =>
  ((bookings.value ?? []) as EarningsBooking[]).filter(b =>
    b.status === 'Completed' &&
    b.completedAt &&
    typeof b.actualFare === 'number'
  )
)

// Calculate earnings between dates
function earningsBetween(start: Date, end: Date) {
  return completedRides.value
    .filter(b => {
      const date = new Date(b.completedAt!)
      return date >= start && date < end
    })
    .reduce((total, b) => total + (b.actualFare ?? 0), 0)
}

// Today's earnings
const todayEarnings = computed(() => {
  const start = new Date()
  start.setHours(0, 0, 0, 0)

  const end = new Date(start)
  end.setDate(end.getDate() + 1)

  return earningsBetween(start, end)
})

// Yesterday's earnings
const yesterdayEarnings = computed(() => {
  const end = new Date()
  end.setHours(0, 0, 0, 0)

  const start = new Date(end)
  start.setDate(start.getDate() - 1)

  return earningsBetween(start, end)
})

// This week's earnings (Monday to Sunday)
const weeklyEarnings = computed(() => {
  const start = new Date()
  start.setHours(0, 0, 0, 0)

  start.setDate(
    start.getDate() - ((start.getDay() + 6) % 7)
  )

  const end = new Date(start)
  end.setDate(end.getDate() + 7)

  return earningsBetween(start, end)
})
</script>

<template>
  <main class="page wallet-page">

    <NuxtLink to="/driver/account" class="back">
      ← Account
    </NuxtLink>

    <div class="wallet-heading">
      <p class="eyebrow">DRIVER FINANCES</p>
      <h1>My Earnings</h1>
      <p class="meta">
        Monitor your earnings from completed rides.
      </p>
    </div>

    <p v-if="pending" class="empty">
      Loading earnings...
    </p>

    <p v-else-if="error" class="wallet-error">
      Could not load your earnings. Please try again.
    </p>

    <template v-else>

      <section class="earnings-overview">

        <p class="eyebrow">YOUR EARNINGS</p>
        <h2>Earnings Overview</h2>

        <!-- TODAY -->
        <article class="earnings-card today">
          <p>Today's Earnings</p>
          <h2>{{ peso(todayEarnings) }}</h2>
          <small>Actual fares collected today</small>
        </article>

        <!-- YESTERDAY -->
        <article class="earnings-card">
          <p>Yesterday's Earnings</p>
          <h2>{{ peso(yesterdayEarnings) }}</h2>
          <small>Actual fares collected yesterday</small>
        </article>

        <!-- THIS WEEK -->
        <article class="earnings-card">
          <p>This Week's Earnings</p>
          <h2>{{ peso(weeklyEarnings) }}</h2>
          <small>Monday to Sunday</small>
        </article>

        <!-- COMPLETED RIDES HISTORY -->
<section class="history-section">
  <div class="history-heading">
    <div>
      <p class="eyebrow">YOUR RECORDS</p>
      <h2>Completed Rides & Earnings</h2>
    </div>

    <span class="transaction-count">
      {{ completedRides.length }} rides
    </span>
  </div>

  <div v-if="!completedRides.length" class="history-empty">
    No completed rides yet.
  </div>

  <article
    v-for="ride in [...completedRides].sort(
      (a, b) =>
        new Date(b.completedAt!).getTime() -
        new Date(a.completedAt!).getTime()
    )"
    :key="ride.id"
    class="history-item"
  >
    <div>
      <strong>
        {{ ride.pickup }} → {{ ride.destination }}
      </strong>

      <p>
        {{ new Date(ride.completedAt!).toLocaleString('en-PH') }}
      </p>

      <small>
        {{ ride.paymentMethod === 'online' ? 'GCash' : 'Cash' }}
      </small>
    </div>

    <strong class="history-amount">
      {{ peso(ride.actualFare ?? 0) }}
    </strong>
  </article>
</section>

        <p class="earnings-note">
          Earnings are calculated using actual fares from
          completed rides. Cash and GCash payments are
          collected directly by the driver.
        </p>

      </section>

    </template>

  </main>
</template>

<style scoped>
.wallet-page {
  max-width: 900px;
  margin: 0 auto;
}

.wallet-heading {
  margin: 22px 0 28px;
}

.wallet-heading h1 {
  margin: 4px 0;
  font-size: 30px;
  font-weight: 800;
}

.earnings-overview {
  background: white;
  border: 1px solid #e5eae6;
  border-radius: 20px;
  padding: 25px;
  box-shadow: 0 5px 18px rgba(20, 70, 45, .05);
}

.earnings-overview > h2 {
  font-size: 21px;
  margin: 10px 0 18px;
}

.earnings-card {
  padding: 22px;
  margin-bottom: 14px;
  border-radius: 16px;
  background: #f4f7f4;
  border: 1px solid #e5eae6;
}

.earnings-card.today {
  background: #17613d;
  color: white;
  border-color: #17613d;
}

.earnings-card p {
  margin: 0;
  font-size: 15px;
  font-weight: 500;
}

.earnings-card h2 {
  font-size: 32px;
  font-weight: 800;
  margin: 12px 0 5px;
}

.earnings-card small {
  font-size: 13px;
  opacity: .8;
}

.earnings-note {
  color: #78837c;
  font-size: 13px;
  line-height: 1.6;
  margin: 18px 0 0;
}

.wallet-error {
  color: #9b1c1c;
  background: #fbeaea;
  padding: 14px;
  border-radius: 12px;
}

@media (max-width: 600px) {
  .wallet-page {
    padding: 16px;
  }

  .earnings-overview {
    padding: 18px;
  }

  .earnings-card {
    padding: 19px;
  }

  .earnings-card h2 {
    font-size: 27px;
  }
}

.history-section {
  margin-top: 28px;
}

.history-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  margin-bottom: 15px;
}

.history-heading h2 {
  font-size: 20px;
  margin: 5px 0;
}

.history-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 18px;
  background: white;
  border: 1px solid #e5eae6;
  border-radius: 14px;
  margin-bottom: 10px;
}

.history-item p {
  font-size: 12px;
  color: #78837c;
  margin: 6px 0;
}

.history-item small {
  color: #78837c;
}

.history-amount {
  color: #17613d;
  white-space: nowrap;
}

.history-empty {
  padding: 30px;
  text-align: center;
  background: white;
  border: 1px solid #e5eae6;
  border-radius: 14px;
  color: #78837c;
}

</style>
