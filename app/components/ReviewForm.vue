<script setup lang="ts">
const props = defineProps<{
  busy: boolean
  error: string
}>()

const emit = defineEmits<{
  submit: [
    payload: {
      rating: number
      tags: string[]
      comment: string
    }
  ]
}>()

const rating = ref(0)
const tags = ref<string[]>([])
const comment = ref('')
const localError = ref('')

watch(rating, () => {
  localError.value = ''
})

function send() {
  if (props.busy) return

  localError.value = ''

  if (!rating.value) {
    localError.value = 'Choose a star rating.'
    return
  }

  emit('submit', {
    rating: rating.value,
    tags: [...tags.value],
    comment: comment.value.trim()
  })
}
</script>

<template>
  <form
    class="review-form"
    novalidate
    @submit.prevent="send"
  >

    <!-- =====================================
         ERROR MESSAGE
    ====================================== -->

    <p
      v-if="error || localError"
      class="review-error"
      role="alert"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" />

        <path d="M12 8v4M12 16h.01" />
      </svg>

      <span>
        {{ error || localError }}
      </span>
    </p>

    <!-- =====================================
         YOUR RATING
    ====================================== -->

    <fieldset class="review-fieldset">

      <legend class="sr-only">
        Your rating
      </legend>

      <div class="field-heading" aria-hidden="true">
        Your rating
      </div>

      <div class="rating-options">

        <label
          v-for="n in 5"
          :key="n"
          class="rating-option"
          :class="{
            'is-selected': rating === n
          }"
        >
          <input
            v-model.number="rating"
            type="radio"
            name="rating"
            :value="n"
            :disabled="busy"
            :aria-label="`${n} ${n === 1 ? 'star' : 'stars'}`"
          />

          <span class="rating-value">
            {{ n }}
          </span>

          <svg
            class="rating-star"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path
              d="M12 2.5l2.9 5.88 6.49.94-4.7 4.58 1.11 6.47L12 17.31l-5.8 3.06 1.11-6.47-4.7-4.58 6.49-.94L12 2.5z"
            />
          </svg>
        </label>

      </div>

    </fieldset>

    <!-- =====================================
         WHAT WENT WELL
    ====================================== -->

    <fieldset class="review-fieldset">

      <legend class="sr-only">
        What went well? (optional)
      </legend>

      <div class="field-heading" aria-hidden="true">
        What went well?

        <span class="optional-label">
          (optional)
        </span>
      </div>

      <div class="tag-options">

        <label
          v-for="tag in reviewTags"
          :key="tag"
          class="tag-option"
          :class="{
            'is-selected': tags.includes(tag)
          }"
        >
          <input
            v-model="tags"
            type="checkbox"
            :value="tag"
            :disabled="busy"
          />

          <span>
            {{ tag }}
          </span>
        </label>

      </div>

    </fieldset>

    <!-- =====================================
         COMMENT FIELD
    ====================================== -->

    <div class="comment-section">

      <label
        for="fb-comment"
        class="comment-label"
      >
        Comment

        <span class="optional-label">
          (optional, at most {{ MAX_COMMENT }} characters)
        </span>
      </label>

      <textarea
        id="fb-comment"
        v-model="comment"
        class="comment-input"
        :maxlength="MAX_COMMENT"
        :disabled="busy"
        rows="4"
        placeholder="Share your thoughts about this ride..."
        aria-describedby="comment-counter feedback-privacy"
      ></textarea>

      <!-- CHARACTER COUNTER -->

      <div
        id="comment-counter"
        class="character-counter"
        :class="{
          'limit-reached': comment.length >= MAX_COMMENT
        }"
      >
        {{ comment.length }} / {{ MAX_COMMENT }}
      </div>

    </div>

    <!-- =====================================
         PRIVACY NOTE
    ====================================== -->

    <div
      id="feedback-privacy"
      class="privacy-note"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" />

        <path d="M12 11v5M12 8h.01" />
      </svg>

      <p>
        Your first name and comment will be visible
        to other passengers.
      </p>
    </div>

    <!-- =====================================
         SEND FEEDBACK BUTTON
    ====================================== -->

    <button
      type="submit"
      class="send-feedback-button"
      :disabled="busy"
      :aria-busy="busy"
    >

      <span
        v-if="busy"
        class="feedback-spinner"
        aria-hidden="true"
      ></span>

      <svg
        v-else
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="m22 2-7 20-4-9-9-4 20-7Z" />

        <path d="M22 2 11 13" />
      </svg>

      <span>
        {{ busy ? 'Sending...' : 'Send feedback' }}
      </span>

    </button>

  </form>
</template>

<style scoped>

/* =========================================
   DESIGN TOKENS
========================================= */

.review-form {
  --review-green: #17613d;
  --review-green-dark: #10482e;
  --review-text: #202923;
  --review-muted: #68736d;
  --review-border: #e0e6e1;

  display: flex;
  flex-direction: column;

  gap: 16px;

  width: 100%;
  min-width: 0;

  margin: 0;
  padding: 0;

  font-family: inherit;

  box-sizing: border-box;
}

.review-form *,
.review-form *::before,
.review-form *::after {
  box-sizing: border-box;
}

/* =========================================
   FIELDSET CARDS
========================================= */

.review-fieldset {
  display: block;

  width: 100%;
  min-width: 0;

  margin: 0 !important;
  padding: 15px 16px !important;

  background: #ffffff !important;

  border: 1px solid var(--review-border) !important;
  border-radius: 14px !important;

  box-shadow:
    0 2px 7px rgba(24, 49, 34, 0.035);
}

.field-heading {
  display: block;

  margin: 0 0 10px;

  color: var(--review-text);

  font-size: 16px;
  font-weight: 700;

  line-height: 1.5;
}

.optional-label {
  color: var(--review-muted);

  font-size: 13px;
  font-weight: 400;
}

/* =========================================
   RATING OPTIONS
========================================= */

.rating-options {
  display: flex;

  align-items: center;
  flex-wrap: wrap;

  gap: 8px 18px;
}

.rating-option {
  display: inline-flex !important;

  align-items: center;

  gap: 6px;

  min-height: 36px;

  margin: 0 !important;
  padding: 5px 7px !important;

  background: transparent;

  border: 1px solid transparent;
  border-radius: 8px;

  color: var(--review-text);

  font-size: 15px;
  font-weight: 550;

  line-height: 1.4;

  white-space: nowrap;

  cursor: pointer;

  transition:
    background 0.2s ease,
    border-color 0.2s ease;
}

.rating-option:hover {
  background: #f3f7f4;
}

.rating-option.is-selected {
  background: #e7f2e9;

  border-color: #b6d8c1;

  color: var(--review-green);
}

/* RADIO INPUT */

.rating-option input[type="radio"] {
  appearance: none;
  -webkit-appearance: none;

  display: inline-grid !important;

  place-content: center;

  width: 19px !important;
  height: 19px !important;
  min-width: 19px !important;

  margin: 0 !important;
  padding: 0 !important;

  background: #ffffff;

  border: 1.5px solid #a3ada6;
  border-radius: 50%;

  box-shadow: none !important;

  cursor: pointer;
}

.rating-option input[type="radio"]::before {
  content: "";

  width: 9px;
  height: 9px;

  background: var(--review-green);

  border-radius: 50%;

  transform: scale(0);

  transition: transform 0.15s ease;
}

.rating-option input[type="radio"]:checked {
  border-color: var(--review-green);
}

.rating-option input[type="radio"]:checked::before {
  transform: scale(1);
}

/* STAR ICON */

.rating-star {
  display: block;

  width: 16px;
  height: 16px;

  color: var(--review-text);

  flex-shrink: 0;
}

.rating-option.is-selected .rating-star {
  color: #d6a52c;
}

/* =========================================
   FEEDBACK TAGS
========================================= */

.tag-options {
  display: flex;

  align-items: center;
  flex-wrap: wrap;

  gap: 8px 14px;
}

.tag-option {
  display: inline-flex !important;

  align-items: center;

  gap: 8px;

  min-height: 36px;

  margin: 0 !important;
  padding: 5px 6px !important;

  background: transparent;

  border: 1px solid transparent;
  border-radius: 8px;

  color: var(--review-text);

  font-size: 14px;
  font-weight: 500;

  line-height: 1.4;

  white-space: nowrap;

  cursor: pointer;

  transition:
    background 0.2s ease,
    border-color 0.2s ease;
}

.tag-option:hover {
  background: #f3f7f4;
}

.tag-option.is-selected {
  background: #e7f2e9;

  border-color: #c3deca;

  color: var(--review-green);
}

/* CHECKBOX */

.tag-option input[type="checkbox"] {
  appearance: none;
  -webkit-appearance: none;

  display: inline-grid !important;

  place-content: center;

  width: 18px !important;
  height: 18px !important;
  min-width: 18px !important;

  margin: 0 !important;
  padding: 0 !important;

  background: #ffffff;

  border: 1.5px solid #8b9b91;
  border-radius: 4px;

  box-shadow: none !important;

  cursor: pointer;
}

.tag-option input[type="checkbox"]::before {
  content: "";

  width: 9px;
  height: 5px;

  border-left: 2px solid #ffffff;
  border-bottom: 2px solid #ffffff;

  transform:
    translateY(-1px)
    rotate(-45deg)
    scale(0);
}

.tag-option input[type="checkbox"]:checked {
  background: var(--review-green);

  border-color: var(--review-green);
}

.tag-option input[type="checkbox"]:checked::before {
  transform:
    translateY(-1px)
    rotate(-45deg)
    scale(1);
}

/* =========================================
   COMMENT FIELD
========================================= */

.comment-section {
  display: flex;
  flex-direction: column;

  gap: 8px;

  width: 100%;
}

.comment-label {
  display: block !important;

  margin: 0 !important;

  color: var(--review-text);

  font-size: 15px;
  font-weight: 650;

  line-height: 1.5;
}

.comment-input {
  display: block !important;

  width: 100% !important;
  min-width: 0 !important;

  min-height: 110px;

  margin: 0 !important;
  padding: 13px 14px !important;

  background: #ffffff !important;

  color: var(--review-text);

  border: 1px solid #c9d3cb !important;
  border-radius: 12px !important;

  font-family: inherit;
  font-size: 14px;

  line-height: 1.6;

  box-shadow: none !important;

  resize: vertical;

  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease;
}

.comment-input::placeholder {
  color: #89948c;

  opacity: 1;
}

.comment-input:focus {
  outline: none;

  border-color: var(--review-green) !important;

  box-shadow:
    0 0 0 3px rgba(23, 97, 61, 0.09) !important;
}

/* CHARACTER COUNTER */

.character-counter {
  margin: 0;

  color: var(--review-muted);

  font-size: 12px;
  font-weight: 500;

  line-height: 1.4;
  text-align: right;

  font-variant-numeric: tabular-nums;
}

.character-counter.limit-reached {
  color: #a36a00;
}

/* =========================================
   PRIVACY NOTE
========================================= */

.privacy-note {
  display: flex;

  align-items: flex-start;

  gap: 8px;

  width: 100%;

  color: var(--review-muted);
}

.privacy-note svg {
  display: block;

  width: 17px;
  height: 17px;
  min-width: 17px;

  margin-top: 2px;

  flex-shrink: 0;
}

.privacy-note p {
  margin: 0 !important;

  color: inherit;

  font-size: 13px;
  font-weight: 400;

  line-height: 1.6;
}

/* =========================================
   SEND FEEDBACK BUTTON
========================================= */

.send-feedback-button {
  display: flex !important;

  align-items: center;
  justify-content: center;

  gap: 10px;

  width: 100% !important;

  min-height: 48px !important;

  margin: 0 !important;
  padding: 12px 20px !important;

  background: var(--review-green) !important;

  color: #ffffff !important;

  border: 1px solid transparent !important;
  border-radius: 999px !important;

  font-family: inherit;
  font-size: 15px !important;
  font-weight: 650 !important;

  line-height: 1.5;

  box-shadow: none !important;

  cursor: pointer;

  transition:
    background 0.2s ease,
    opacity 0.2s ease;
}

.send-feedback-button svg {
  width: 19px;
  height: 19px;

  flex-shrink: 0;
}

.send-feedback-button:hover:not(:disabled) {
  background: var(--review-green-dark) !important;
}

.send-feedback-button:disabled {
  opacity: 0.65;

  cursor: not-allowed;
}

/* =========================================
   LOADING SPINNER
========================================= */

.feedback-spinner {
  display: block;

  width: 19px;
  height: 19px;

  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: #ffffff;
  border-radius: 50%;

  animation: feedback-spin 0.8s linear infinite;
}

@keyframes feedback-spin {
  to {
    transform: rotate(360deg);
  }
}

/* =========================================
   ERROR MESSAGE
========================================= */

.review-error {
  display: flex;

  align-items: flex-start;

  gap: 9px;

  margin: 0 !important;
  padding: 12px 14px;

  background: #fbeaea;

  color: #9b1c1c;

  border: 1px solid #f2d4d4;
  border-radius: 10px;

  font-size: 14px;

  line-height: 1.5;
}

.review-error svg {
  width: 19px;
  height: 19px;
  min-width: 19px;

  margin-top: 1px;
}

/* =========================================
   ACCESSIBILITY
========================================= */

.rating-option input:focus-visible,
.tag-option input:focus-visible,
.send-feedback-button:focus-visible {
  outline: 2px solid var(--review-green);
  outline-offset: 3px;
}

.review-form input:disabled {
  cursor: not-allowed;

  opacity: 0.6;
}

.sr-only {
  position: absolute;

  width: 1px;
  height: 1px;

  padding: 0;
  margin: -1px;

  overflow: hidden;

  clip: rect(0, 0, 0, 0);

  white-space: nowrap;

  border: 0;
}

/* =========================================
   MOBILE
========================================= */

@media (max-width: 600px) {

  .review-form {
    gap: 14px;
  }

  .review-fieldset {
    padding: 13px 12px !important;

    border-radius: 12px !important;
  }

  .field-heading {
    margin-bottom: 10px;

    font-size: 15px;
  }

  .rating-options {
    display: grid;

    grid-template-columns:
      repeat(5, minmax(0, 1fr));

    gap: 3px;
  }

  .rating-option {
    justify-content: center;

    flex-wrap: wrap;

    gap: 4px;

    min-width: 0;
    min-height: 44px;

    padding: 6px 2px !important;

    font-size: 13px;
  }

  .rating-option input[type="radio"] {
    width: 16px !important;
    height: 16px !important;
    min-width: 16px !important;
  }

  .rating-option input[type="radio"]::before {
    width: 8px;
    height: 8px;
  }

  .rating-star {
    width: 13px;
    height: 13px;
  }

  .tag-options {
    display: grid;

    grid-template-columns:
      repeat(2, minmax(0, 1fr));

    gap: 5px 6px;
  }

  .tag-option {
    gap: 7px;

    min-height: 40px;

    padding: 5px 4px !important;

    font-size: 13px;

    white-space: normal;
  }

  .comment-label {
    font-size: 14px;
  }

  .optional-label {
    font-size: 12px;
  }

  .comment-input {
    min-height: 115px;

    font-size: 16px;
  }

  .privacy-note p {
    font-size: 12px;
  }

  .send-feedback-button {
    min-height: 48px !important;

    font-size: 14px !important;
  }
}

/* =========================================
   SMALL MOBILE SCREENS
========================================= */

@media (max-width: 360px) {

  .rating-option {
    flex-direction: column;

    gap: 4px;
  }

  .tag-options {
    grid-template-columns: 1fr;
  }
}

/* =========================================
   REDUCED MOTION
========================================= */

@media (prefers-reduced-motion: reduce) {

  .rating-option,
  .tag-option,
  .comment-input,
  .send-feedback-button {
    transition: none;
  }

  .feedback-spinner {
    animation: none;
  }
}
</style>