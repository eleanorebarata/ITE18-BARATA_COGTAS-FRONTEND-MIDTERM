<script setup lang="ts">
import type { Booking, Review } from '~/types/api'
import { useReviewService } from '~/services/reviews'
//passenger ride details
//Review area after a completed ride, report button
const props = defineProps<{
  booking: Booking
}>()

const service = useReviewService()

const review = ref<Review | null>(null)
const loaded = ref(false)
const busy = ref(false)
const error = ref('')

async function loadReview() {
  if (props.booking.status !== 'Completed') {
    loaded.value = true
    return
  }

  try {
    review.value = await service.forBooking(
      props.booking.id
    )
  } catch {
    // The form remains available if loading fails.
  } finally {
    loaded.value = true
  }
}

onMounted(loadReview)

watch(
  () => props.booking.status,
  loadReview
)

async function submit(p: {
  rating: number
  tags: string[]
  comment: string
}) {
  busy.value = true
  error.value = ''

  try {
    review.value = await service.create(
      props.booking.id,
      p
    )
  } catch (e) {
    const err = toApiError(e)

    error.value =
      Object.values(err.fields ?? {})[0] ??
      err.message

    if (err.code === 'ALREADY_REVIEWED') {
      await loadReview()
    }
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="booking-extras">

    <!-- =====================================
         YOUR DRIVER
    ====================================== -->

    <section
      v-if="booking.driver"
      class="extras-card driver-card"
    >
      <h2 class="extras-title">
        Your driver
      </h2>

      <div class="driver-row">

        <!-- DRIVER AVATAR -->

        <NuxtLink
          :to="`/user/drivers/${booking.driver.id}`"
          class="driver-avatar"
          :aria-label="`View ${booking.driver.name}'s profile`"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 64 64"
            fill="none"
            aria-hidden="true"
          >
            <circle
              cx="32"
              cy="32"
              r="32"
              fill="#DCEFE3"
            />

            <path
              d="M10 64V56C10 46 19 41 32 41C45 41 54 46 54 56V64"
              fill="#17613D"
            />

            <path
              d="M25 36H39V45L32 51L25 45V36Z"
              fill="#DCA47E"
            />

            <path
              d="M23 43L32 51L27 57L19 46L23 43Z"
              fill="#FFFFFF"
            />

            <path
              d="M41 43L32 51L37 57L45 46L41 43Z"
              fill="#FFFFFF"
            />

            <path
              d="M32 51L35 56L33 64H30L29 56L32 51Z"
              fill="#123F29"
            />

            <ellipse
              cx="32"
              cy="28"
              rx="12"
              ry="15"
              fill="#F0BC96"
            />

            <path
              d="M20 24C19 15 24 10 32 10C41 10 46 16 44 24L40 21L39 29H25L24 21L20 24Z"
              fill="#35423A"
            />

            <path
              d="M15 17C15 11 23 6 32 6C41 6 49 11 49 17L43 22H21L15 17Z"
              fill="#17613D"
            />

            <path
              d="M20 19H44V23C36 27 28 27 20 23V19Z"
              fill="#10482E"
            />

            <circle
              cx="32"
              cy="13"
              r="3"
              fill="#E8C35C"
            />
          </svg>
        </NuxtLink>

        <!-- DRIVER INFORMATION -->

        <div class="driver-details">
          <NuxtLink
            :to="`/user/drivers/${booking.driver.id}`"
            class="driver-name"
          >
            {{ booking.driver.name }}
          </NuxtLink>

          <p class="driver-meta">
            {{ booking.driver.vehicleType }}

            <span class="meta-dot">
              &middot;
            </span>

            Plate {{ booking.driver.plateNumber }}
          </p>
        </div>

        <!-- REPORT DRIVER -->

        <div class="driver-report">
          <ReportButton
            :booking-id="booking.id"
            target-type="driver"
            label="Report this driver"
          />
        </div>

      </div>
    </section>

    <!-- =====================================
         YOUR FEEDBACK
    ====================================== -->

    <section
      v-if="booking.status === 'Completed' && loaded"
      class="extras-card feedback-card"
    >
      <h2 class="extras-title">
        Your feedback
      </h2>

      <!-- ALREADY SUBMITTED FEEDBACK -->

      <template v-if="review">

        <div class="feedback-success" role="status">
          <span class="success-icon">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="m5 12 4 4L19 6" />
            </svg>
          </span>

          <div>
            <strong>Feedback submitted</strong>

            <p>
              Thank you for sharing your experience.
            </p>
          </div>
        </div>

        <div class="submitted-review">

          <div class="submitted-rating">
            <span class="review-label">
              Your rating
            </span>

            <div class="rating-display">
              <RatingStars :value="review.rating" />

              <strong>
                {{ review.rating }}/5
              </strong>
            </div>
          </div>

          <div
            v-if="review.tags.length"
            class="submitted-tags"
          >
            <span
              v-for="tag in review.tags"
              :key="tag"
              class="review-tag"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="m5 12 4 4L19 6" />
              </svg>

              {{ tag }}
            </span>
          </div>

          <div
            v-if="review.comment"
            class="submitted-comment"
          >
            <span class="review-label">
              Your comment
            </span>

            <p>{{ review.comment }}</p>
          </div>

        </div>

        <p class="feedback-note">
          Your feedback helps other passengers choose.
        </p>

      </template>

      <!-- NEW FEEDBACK FORM -->

      <template v-else>

        <p class="feedback-description">
          How was your ride? Your feedback helps other
          passengers choose.
        </p>

        <ReviewForm
          :busy="busy"
          :error="error"
          @submit="submit"
        />

      </template>

    </section>

  </div>
</template>

<style scoped>

/* =========================================
   DESIGN TOKENS
========================================= */

.booking-extras {
  --extras-green: #17613d;
  --extras-green-dark: #10482e;
  --extras-text: #202923;
  --extras-muted: #68736d;
  --extras-border: #e0e6e1;

  display: flex;
  flex-direction: column;

  gap: 18px;

  width: 100%;
  min-width: 0;

  margin-top: 20px;

  box-sizing: border-box;
}

.booking-extras *,
.booking-extras *::before,
.booking-extras *::after {
  box-sizing: border-box;
}

/* =========================================
   SECTION CARDS
========================================= */

.extras-card {
  width: 100%;
  min-width: 0;

  margin: 0 !important;
  padding: 22px !important;

  background: #ffffff;

  border: 1px solid var(--extras-border);
  border-radius: 20px;

  box-shadow:
    0 3px 12px rgba(24, 49, 34, 0.045);
}

.extras-title {
  margin: 0 0 18px !important;

  color: var(--extras-green);

  font-size: 22px !important;
  font-weight: 750;

  line-height: 1.3;
  letter-spacing: normal;
}

/* =========================================
   DRIVER INFORMATION
========================================= */

.driver-row {
  display: flex;

  align-items: center;

  gap: 14px;

  width: 100%;
  min-width: 0;
}

/* DRIVER AVATAR */

.driver-avatar {
  display: flex;

  align-items: center;
  justify-content: center;

  width: 64px;
  height: 64px;
  min-width: 64px;

  background: #dcefe3;

  border-radius: 50%;

  overflow: hidden;

  flex-shrink: 0;

  text-decoration: none;
}

.driver-avatar svg {
  display: block;

  width: 100%;
  height: 100%;
}

/* DRIVER NAME AND VEHICLE */

.driver-details {
  display: flex;
  flex-direction: column;

  flex: 1;

  gap: 4px;

  min-width: 0;
}

.driver-name {
  display: block;

  color: var(--extras-text) !important;

  font-size: 18px;
  font-weight: 750;

  line-height: 1.4;

  text-decoration: none !important;

  overflow-wrap: anywhere;
}

.driver-name:hover {
  color: var(--extras-green) !important;
}

.driver-meta {
  margin: 0 !important;

  color: var(--extras-muted);

  font-size: 14px;
  font-weight: 400;

  line-height: 1.5;

  overflow-wrap: anywhere;
}

.meta-dot {
  margin: 0 2px;
}

/* =========================================
   REPORT DRIVER BUTTON
========================================= */

.driver-report {
  display: flex;

  align-items: center;

  flex-shrink: 0;
}

.driver-report :deep(> span) {
  display: flex;
  flex-direction: column;

  gap: 8px;
}

.driver-report :deep(> span > button) {
  display: inline-flex !important;

  align-items: center;
  justify-content: center;

  gap: 8px;

  min-height: 42px !important;

  margin: 0 !important;
  padding: 10px 16px !important;

  background: #ffffff !important;

  color: var(--extras-green) !important;

  border: 1px solid var(--extras-green) !important;
  border-radius: 999px !important;

  font-family: inherit;
  font-size: 14px !important;
  font-weight: 650 !important;

  line-height: 1.4;
  white-space: nowrap;

  box-shadow: none !important;

  cursor: pointer;

  transition:
    background 0.2s ease,
    color 0.2s ease;
}

/* FLAG ICON */

.driver-report :deep(> span > button)::before {
  content: "";

  display: inline-block;

  width: 17px;
  height: 17px;

  flex-shrink: 0;

  background: currentColor;

  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 22V3m0 1c6-5 10 5 16 0v12c-6 5-10-5-16 0'/%3E%3C/svg%3E")
    center / contain no-repeat;
}

.driver-report :deep(> span > button:hover) {
  background: #eaf4ed !important;
}

.driver-report :deep(> span > span[role="status"]) {
  display: block;

  max-width: 220px;

  margin: 0 !important;

  color: var(--extras-green);

  font-size: 12px;
  line-height: 1.5;
}

/* =========================================
   FEEDBACK HEADING
========================================= */

.feedback-card .extras-title {
  margin-bottom: 6px !important;
}

.feedback-description {
  margin: 0 0 20px !important;

  color: var(--extras-muted);

  font-size: 14px;
  font-weight: 400;

  line-height: 1.6;
}

/* =========================================
   SUBMITTED FEEDBACK
========================================= */

.feedback-success {
  display: flex;

  align-items: center;

  gap: 12px;

  margin-top: 16px;
  padding: 14px;

  background: #e4f2e8;

  border-radius: 12px;

  color: var(--extras-green);
}

.success-icon {
  display: flex;

  align-items: center;
  justify-content: center;

  width: 36px;
  height: 36px;
  min-width: 36px;

  background: var(--extras-green);

  color: #ffffff;

  border-radius: 50%;
}

.success-icon svg {
  width: 21px;
  height: 21px;
}

.feedback-success strong {
  font-size: 15px;
  font-weight: 700;
}

.feedback-success p {
  margin: 3px 0 0 !important;

  font-size: 13px;

  line-height: 1.5;
}

.submitted-review {
  display: flex;
  flex-direction: column;

  gap: 16px;

  margin-top: 18px;
}

.submitted-rating {
  display: flex;
  flex-direction: column;

  gap: 8px;
}

.review-label {
  color: var(--extras-text);

  font-size: 14px;
  font-weight: 650;
}

.rating-display {
  display: flex;

  align-items: center;

  gap: 10px;
}

.rating-display strong {
  color: var(--extras-green);

  font-size: 14px;
}

/* REVIEW TAGS */

.submitted-tags {
  display: flex;

  flex-wrap: wrap;

  gap: 8px;
}

.review-tag {
  display: inline-flex;

  align-items: center;

  gap: 5px;

  padding: 6px 10px;

  background: #eaf4ed;

  color: var(--extras-green);

  border-radius: 999px;

  font-size: 13px;
  font-weight: 500;
}

.review-tag svg {
  width: 14px;
  height: 14px;
}

/* SUBMITTED COMMENT */

.submitted-comment {
  display: flex;
  flex-direction: column;

  gap: 7px;

  padding: 14px;

  background: #f5f7f4;

  border-radius: 12px;
}

.submitted-comment p {
  margin: 0 !important;

  color: var(--extras-text);

  font-size: 14px;

  line-height: 1.6;

  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.feedback-note {
  margin: 16px 0 0 !important;

  color: var(--extras-muted);

  font-size: 13px;

  line-height: 1.5;
}

/* =========================================
   ACCESSIBILITY
========================================= */

.driver-avatar:focus-visible,
.driver-name:focus-visible,
.driver-report :deep(> span > button:focus-visible) {
  outline: 2px solid var(--extras-green);
  outline-offset: 3px;
}

/* =========================================
   MOBILE
========================================= */

@media (max-width: 600px) {

  .booking-extras {
    gap: 14px;

    margin-top: 16px;
  }

  .extras-card {
    padding: 18px !important;

    border-radius: 18px;
  }

  .extras-title {
    margin-bottom: 16px !important;

    font-size: 20px !important;
  }

  .driver-row {
    flex-wrap: wrap;

    gap: 12px;
  }

  .driver-avatar {
    width: 56px;
    height: 56px;
    min-width: 56px;
  }

  .driver-name {
    font-size: 17px;
  }

  .driver-meta {
    font-size: 13px;
  }

  .driver-report {
    width: 100%;

    margin-top: 3px;
  }

  .driver-report :deep(> span) {
    width: 100%;
  }

  .driver-report :deep(> span > button) {
    width: 100%;

    min-height: 44px !important;
  }

  .driver-report :deep(> span > span[role="status"]) {
    max-width: none;
  }

  .feedback-description {
    margin-bottom: 16px !important;

    font-size: 14px;
  }
}
</style>