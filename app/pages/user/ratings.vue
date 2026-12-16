<script setup lang="ts">
import { useBookingService } from '~/services/bookings'
import { useReviewService } from '~/services/reviews'

definePageMeta({ middleware: ['auth', 'role'], role: 'passenger' })

const bookings = useBookingService()
const reviews = useReviewService()

const { data, pending, error } = await useAsyncData(
  'my-ratings',
  async () => {
    const done = (await bookings.list()).filter(b => b.status === 'Completed')
    const rows = await Promise.all(
      done.map(async booking => ({ booking, review: await reviews.forBooking(booking.id) }))
    )

    return rows
      .flatMap(({ booking, review }) => (review ? [{ booking, review }] : []))
      .sort((a, b) => Date.parse(b.review.createdAt) - Date.parse(a.review.createdAt))
  },
  { server: false }
)

const when = (iso: string) =>
  new Date(iso).toLocaleDateString('en-PH', { dateStyle: 'medium' })
</script>

<template>
  <main class="ratings-page">
    <NuxtLink to="/user/account" class="ratings-back">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="m12 19-7-7 7-7" />
        <path d="M5 12h14" />
      </svg>
      Back
    </NuxtLink>

    <header class="ratings-heading">
      <h1>My ratings</h1>
      <p>Ratings you gave after your completed rides.</p>
    </header>

    <p v-if="pending" class="ratings-card muted" role="status">Loading your ratings...</p>

    <p v-else-if="error" class="ratings-card failed" role="alert">{{ toApiError(error).message }}</p>

    <p v-else-if="!data?.length" class="ratings-card muted">You have not rated any rides yet.</p>

    <ul v-else class="ratings-list">
      <li v-for="{ booking, review } in data" :key="review.id">
        <NuxtLink :to="`/user/bookings/${booking.id}`" class="ratings-card">
          <strong>{{ booking.driver?.name ?? 'Driver' }}</strong>
          <span class="muted">{{ booking.pickup }} → {{ booking.destination }}</span>
          <span class="score">
            <RatingStars :value="review.rating" />
            {{ review.rating }}/5
          </span>
          <span v-if="review.tags.length" class="tags">
            <span v-for="tag in review.tags" :key="tag">{{ tag }}</span>
          </span>
          <span v-if="review.comment" class="comment">{{ review.comment }}</span>
          <span class="muted">Rated {{ when(review.createdAt) }}</span>
        </NuxtLink>
      </li>
    </ul>
  </main>
</template>

<style scoped>
.ratings-page {
  width: 100%;
  max-width: 840px;
  margin: 0 auto;
  padding: 24px 24px 40px;
  box-sizing: border-box;
  color: #17251d;
}

.ratings-back {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 20px;
  color: #17613d;
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
}

.ratings-back svg {
  width: 19px;
  height: 19px;
}

.ratings-heading {
  margin-bottom: 24px;
}

.ratings-heading h1 {
  margin: 0 0 8px;
  font-size: 32px;
  font-weight: 750;
  line-height: 1.25;
}

.ratings-heading p {
  margin: 0;
  color: #68736d;
}

.ratings-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.ratings-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  margin: 0;
  padding: 20px 22px;
  background: #ffffff;
  border: 1px solid #e8ede8;
  border-radius: 16px;
  color: inherit;
  font-size: 14px;
  text-decoration: none;
  overflow-wrap: anywhere;
}

.ratings-card strong {
  font-size: 18px;
}

.muted {
  color: #68736d;
}

.failed {
  color: #9b1c1c;
}

.score {
  display: flex;
  align-items: center;
  gap: 10px;
  color: #17613d;
  font-weight: 700;
}

.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.tags span {
  padding: 5px 10px;
  border-radius: 999px;
  background: #eaf4ed;
  color: #17613d;
}

@media (width < 768px) {
  .ratings-page {
    padding: 20px 16px 110px;
  }

  .ratings-heading h1 {
    font-size: 28px;
  }

  .ratings-card {
    padding: 16px;
  }
}
</style>
