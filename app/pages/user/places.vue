<script setup lang="ts">
import {
  Search,
  X,
  SlidersHorizontal,
  Check
} from 'lucide-vue-next'

import { useTransportService } from '~/services/transport'

definePageMeta({
  middleware: ['auth', 'role'],
  role: 'passenger'
})

const service = useTransportService()
const draft = useBookingDraftStore()

const { data: places, pending } = await useAsyncData(
  'places-guide',
  () => service.places(),
  { server: false }
)

const q = ref('')
const sort = ref<'az' | 'za'>('az')
const sortOpen = ref(false)

const searchInput = ref<HTMLInputElement>()
const sortContainer = ref<HTMLElement>()
const sortButton = ref<HTMLButtonElement>()

const shown = computed(() => {
  const term = q.value.trim().toLowerCase()

  const list = (places.value ?? []).filter(p =>
    !term
    || p.name.toLowerCase().includes(term)
    || (p.description ?? '').toLowerCase().includes(term)
    || (p.address ?? '').toLowerCase().includes(term)
  )

  return [...list].sort((a, b) =>
    sort.value === 'az'
      ? a.name.localeCompare(b.name)
      : b.name.localeCompare(a.name)
  )
})

function clearSearch() {
  q.value = ''
  searchInput.value?.focus()
}

function selectSort(value: 'az' | 'za') {
  sort.value = value
  sortOpen.value = false
  sortButton.value?.focus()
}

function closeOutside(event: MouseEvent) {
  if (
    sortContainer.value
    && !sortContainer.value.contains(event.target as Node)
  ) {
    sortOpen.value = false
  }
}

function closeOnEscape(event: KeyboardEvent) {
  if (event.key === 'Escape' && sortOpen.value) {
    sortOpen.value = false
    sortButton.value?.focus()
  }
}

onMounted(() => {
  document.addEventListener('click', closeOutside)
  document.addEventListener('keydown', closeOnEscape)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', closeOutside)
  document.removeEventListener('keydown', closeOnEscape)
})

async function bookFrom(id: string) {
  draft.reset()
  draft.pickupId = id
  await navigateTo('/user/book')
}
</script>

<template>
  <main class="page places-page">

    <!-- PAGE HEADING -->
    <div class="places-heading">
      <p class="eyebrow">Campus guide</p>
      <h1>Pickup points and destinations</h1>
    </div>

    <!-- SEARCH PILL -->
    <div class="search-pill">

      <!-- SEARCH ICON -->
      <Search
        class="search-icon"
        :size="19"
        :stroke-width="1.8"
        aria-hidden="true"
      />

      <!-- SEARCH INPUT -->
      <input
        id="search"
        ref="searchInput"
        v-model="q"
        type="search"
        class="places-search-input"
        placeholder="Search places"
        aria-label="Search places"
        autocomplete="off"
      />

      <!-- CLEAR SEARCH BUTTON -->
      <button
        type="button"
        class="pill-button clear-button"
        aria-label="Clear search"
        @click="clearSearch"
      >
        <X
          :size="19"
          :stroke-width="1.8"
        />
      </button>

      <!-- DIVIDER -->
      <span
        class="pill-divider"
        aria-hidden="true"
      />

      <!-- SORT BUTTON -->
      <div
        ref="sortContainer"
        class="sort-container"
      >
        <button
          ref="sortButton"
          type="button"
          class="pill-button sort-button"
          :class="{ 'sort-active': sortOpen }"
          :aria-expanded="sortOpen"
          aria-controls="places-sort-options"
          aria-label="Sort places"
          @click="sortOpen = !sortOpen"
        >
          <SlidersHorizontal
            :size="20"
            :stroke-width="1.8"
          />
        </button>

        <!-- SORT POPUP -->
        <Transition name="sort-menu">
          <div
            v-if="sortOpen"
            id="places-sort-options"
            class="sort-dropdown"
            role="group"
            aria-label="Sort order"
          >

            <button
              type="button"
              class="sort-option"
              :aria-pressed="sort === 'az'"
              @click="selectSort('az')"
            >
              <span>A to Z</span>

              <Check
                v-if="sort === 'az'"
                :size="17"
                :stroke-width="2.4"
                class="sort-check"
              />
            </button>

            <button
              type="button"
              class="sort-option"
              :aria-pressed="sort === 'za'"
              @click="selectSort('za')"
            >
              <span>Z to A</span>

              <Check
                v-if="sort === 'za'"
                :size="17"
                :stroke-width="2.4"
                class="sort-check"
              />
            </button>

          </div>
        </Transition>

      </div>

    </div>

    <!-- LOADING STATE -->
    <p v-if="pending" class="meta places-count">
      Loading...
    </p>

    <template v-else>

      <!-- NUMBER OF PLACES -->
      <p
        class="meta places-count"
        role="status"
      >
        {{ shown.length }}
        place{{ shown.length === 1 ? '' : 's' }} shown
      </p>

      <!-- EMPTY STATE -->
      <p
        v-if="!shown.length"
        class="empty"
      >
        No places match your search.
      </p>

      <!-- CAMPUS PLACES -->
      <div class="places-list">

        <article
          v-for="p in shown"
          :key="p.id"
          class="card flush place-card"
        >

          <!-- CAMPUS IMAGE -->
        <div class="photo tall place-photo">
        <img
          v-if="p.photo"
          :src="p.photo"
          :alt="p.name"
          class="place-uploaded-photo"
  />
</div>

          <!-- PLACE INFORMATION -->
          <div class="place-body">

            <div class="place-info">

              <h2>{{ p.name }}</h2>

              <p class="place-description">
                {{ p.description ?? 'Campus pickup and drop-off point.' }}
              </p>

              <p class="place-address">
                {{ p.address ?? 'CSU Main Campus' }}
              </p>

            </div>

            <!-- BOOK FROM HERE BUTTON -->
            <button
              type="button"
              class="book-place-button"
              @click="bookFrom(p.id)"
            >
              Book from here
            </button>

          </div>

        </article>

      </div>

    </template>

  </main>
</template>

<style scoped>
/* ========================================
   PLACES PAGE
======================================== */

.places-page {
  --places-green: #17613d;

  box-sizing: border-box;
  min-width: 0;
}

/* ========================================
   PAGE HEADING
======================================== */

.places-heading {
  margin-bottom: 22px;
}

.places-heading .eyebrow {
  margin: 0 0 8px;

  color: var(--places-green);

  font-size: 11px;
  font-weight: 750;
  letter-spacing: 1.2px;
  text-transform: uppercase;
}

.places-heading h1 {
  margin: 0;

  color: #17271e;

  font-size: 30px;
  font-weight: 800;
  line-height: 1.2;
  letter-spacing: -0.8px;
}

/* ========================================
   SINGLE SEARCH PILL
======================================== */

.search-pill {
  position: relative;

  display: flex;
  align-items: center;
  gap: 10px;

  width: 100%;
  height: 44px;
  min-height: 44px;

  margin: 0 0 20px;
  padding: 0 8px 0 16px;

  background: var(--places-green);

  border: 1px solid transparent;
  border-radius: 999px;

  box-sizing: border-box;
  overflow: visible;

  z-index: 10;
}

.search-pill:focus-within {
  box-shadow: 0 0 0 3px rgba(23, 97, 61, 0.15);
}

/* SEARCH ICON */

.search-icon {
  display: block;
  flex-shrink: 0;

  color: #dcebe2;
}

/* SEARCH INPUT */

.search-pill .places-search-input {
  display: block;

  flex: 1;
  width: 100%;
  min-width: 0;

  height: 42px;
  min-height: 0;

  margin: 0;
  padding: 0;

  background: transparent !important;

  border: none !important;
  border-radius: 0;

  outline: none !important;
  box-shadow: none !important;

  color: #ffffff;

  font-family: inherit;
  font-size: 14px;
  font-weight: 400;

  appearance: none;
  box-sizing: border-box;
}

.search-pill .places-search-input:focus {
  border: none !important;
  outline: none !important;
  box-shadow: none !important;
}

.places-search-input::placeholder {
  color: #d6e6dc;
  opacity: 1;
}

/* REMOVE DEFAULT BROWSER SEARCH X */

.places-search-input::-webkit-search-cancel-button,
.places-search-input::-webkit-search-decoration {
  -webkit-appearance: none;
  appearance: none;
}

/* ========================================
   CLEAR AND SORT ICON BUTTONS
======================================== */

.search-pill .pill-button {
  display: flex;
  align-items: center;
  justify-content: center;

  width: 34px;
  height: 34px;

  min-width: 34px;
  min-height: 34px;

  flex-shrink: 0;

  padding: 0;
  margin: 0;

  background: transparent !important;
  color: #dcebe2 !important;

  border: none !important;
  border-radius: 50%;

  box-shadow: none !important;

  cursor: pointer;

  transition:
    background 0.2s ease,
    color 0.2s ease;
}

.search-pill .pill-button:hover {
  background: rgba(255, 255, 255, 0.12) !important;
  color: #ffffff !important;
}

.search-pill .pill-button:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 1px;
}

.search-pill .pill-button svg {
  display: block;
  flex-shrink: 0;

  color: inherit;
  stroke: currentColor;
}

.search-pill .sort-button.sort-active {
  background: rgba(255, 255, 255, 0.16) !important;
  color: #ffffff !important;
}

/* DIVIDER BETWEEN X AND SORT */

.pill-divider {
  display: block;

  width: 1px;
  height: 23px;

  flex-shrink: 0;

  background: rgba(255, 255, 255, 0.25);
}

/* ========================================
   SORT POPUP
======================================== */

.sort-container {
  position: relative;

  display: flex;
  align-items: center;

  flex-shrink: 0;
}

.sort-dropdown {
  position: absolute;

  top: calc(100% + 12px);
  right: 0;

  width: 165px;
  padding: 5px;

  background: #ffffff;

  border: 1px solid #e1e8e2;
  border-radius: 13px;

  box-shadow: 0 8px 24px rgba(26, 58, 39, 0.14);

  box-sizing: border-box;

  z-index: 100;
}

.search-pill .sort-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;

  width: 100%;
  min-height: 40px;

  margin: 0;
  padding: 9px 12px;

  background: transparent !important;
  color: #26382e !important;

  border: none !important;
  border-radius: 8px;

  box-shadow: none !important;

  font-family: inherit;
  font-size: 14px;
  font-weight: 500;
  text-align: left;

  cursor: pointer;

  transition: background 0.2s ease;
}

.search-pill .sort-option:hover {
  background: #edf4ef !important;
}

.sort-option:focus-visible {
  outline: 2px solid var(--places-green);
  outline-offset: -2px;
}

.sort-check {
  color: var(--places-green);
  flex-shrink: 0;
}

/* SORT POPUP ANIMATION */

.sort-menu-enter-active,
.sort-menu-leave-active {
  transition:
    opacity 0.15s ease,
    transform 0.15s ease;
}

.sort-menu-enter-from,
.sort-menu-leave-to {
  opacity: 0;
  transform: translateY(-5px);
}

/* ========================================
   PLACES COUNT
======================================== */

.places-count {
  margin: 0 0 14px;

  color: #78857c;

  font-size: 14px;
  font-weight: 400;
  line-height: 1.5;
}

/* ========================================
   CAMPUS PLACE CARDS
======================================== */

.places-list {
  display: flex;
  flex-direction: column;
  gap: 16px;

  width: 100%;
}

.places-list .place-card {
  width: 100%;

  margin: 0;
  padding: 0;

  background: #ffffff;

  border: 1px solid #e7ece7;
  border-radius: 17px;

  box-shadow: 0 5px 18px rgba(25, 60, 40, 0.05);

  box-sizing: border-box;
  overflow: hidden;
}

/* CAMPUS IMAGE */

.place-card .place-photo {
  display: block;

  width: 100%;
  height: 150px;
  min-height: 150px;

  margin: 0;

  background-size: cover;
  background-position: center;

  border-radius: 0;
}

/* ========================================
   PLACE INFORMATION AND BOOK BUTTON
======================================== */

.place-body {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;

  padding: 18px 20px;

  box-sizing: border-box;
}

.place-info {
  flex: 1;
  min-width: 0;
}

.place-info h2 {
  margin: 0 0 6px;

  color: #192a20;

  font-size: 19px;
  font-weight: 750;
  line-height: 1.3;
  letter-spacing: -0.3px;
}

.place-description {
  margin: 0 0 3px;

  color: #647168;

  font-size: 14px;
  line-height: 1.5;
}

.place-address {
  margin: 0;

  color: #647168;

  font-size: 14px;
  line-height: 1.5;
}

/* ========================================
   SOLID GREEN BOOK FROM HERE BUTTON
======================================== */

.place-card .book-place-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;

  flex-shrink: 0;

  min-height: 40px;

  margin: 0;
  padding: 9px 19px;

  background: var(--places-green) !important;
  color: #ffffff !important;

  border: 1px solid var(--places-green);
  border-radius: 999px;

  box-shadow: none;

  font-family: inherit;
  font-size: 14px;
  font-weight: 650;
  line-height: 1.3;

  white-space: nowrap;

  cursor: pointer;

  transition:
    background 0.2s ease,
    border-color 0.2s ease;
}

.place-card .book-place-button:hover {
  background: #124e31 !important;
  border-color: #124e31;
}

.place-card .book-place-button:focus-visible {
  outline: 2px solid var(--places-green);
  outline-offset: 3px;
}

/* ========================================
   DESKTOP
======================================== */

@media (min-width: 1024px) {
  .places-heading {
    margin-bottom: 24px;
  }

  .places-heading h1 {
    font-size: 30px;
  }

  .search-pill {
    height: 44px;
    min-height: 44px;
    margin-bottom: 24px;
  }

  .place-card .place-photo {
    height: 150px;
    min-height: 150px;
  }

  .place-body {
    padding: 20px 22px;
  }

  .place-info h2 {
    font-size: 20px;
  }

  .place-card .book-place-button {
    align-self: center;
    transform: translateY(4px);
  }
}

/* ========================================
   TABLET
======================================== */

@media (min-width: 768px) and (max-width: 1023px) {
  .places-heading h1 {
    font-size: 25px;
  }

  .places-heading {
    margin-bottom: 20px;
  }

  .place-card .place-photo {
    height: 145px;
    min-height: 145px;
  }

  .place-body {
    gap: 14px;
    padding: 16px;
  }

  .place-info h2 {
    font-size: 18px;
  }

  .place-description,
  .place-address {
    font-size: 13px;
  }

  .place-card .book-place-button {
    font-size: 13px;
    padding: 9px 13px;
  }
}

/* ========================================
   MOBILE
======================================== */

@media (max-width: 767px) {
  .places-heading {
    margin-bottom: 18px;
  }

  .places-heading .eyebrow {
    font-size: 11px;
    margin-bottom: 6px;
  }

  .places-heading h1 {
    font-size: 25px;
    line-height: 1.25;
    letter-spacing: -0.6px;
  }

  .search-pill {
    height: 44px;
    min-height: 44px;

    gap: 7px;

    padding: 0 6px 0 13px;
    margin-bottom: 17px;
  }

  .search-pill .places-search-input {
    font-size: 16px;
  }

  .search-icon {
    width: 18px;
    height: 18px;
  }

  .search-pill .pill-button {
    width: 32px;
    height: 32px;

    min-width: 32px;
    min-height: 32px;
  }

  .pill-divider {
    height: 20px;
  }

  .sort-dropdown {
    width: 150px;
  }

  .places-count {
    font-size: 13px;
    margin-bottom: 12px;
  }

  .places-list {
    gap: 14px;
  }

  .places-list .place-card {
    border-radius: 15px;
  }

  .place-card .place-photo {
    height: 145px;
    min-height: 145px;
  }

  .place-body {
    flex-wrap: wrap;
    align-items: center;

    gap: 12px;
    padding: 15px;
  }

  .place-info {
    flex: 1 1 180px;
  }

  .place-info h2 {
    font-size: 18px;
    margin-bottom: 5px;
  }

  .place-description,
  .place-address {
    font-size: 13px;
    line-height: 1.5;
  }

  .place-card .book-place-button {
    min-height: 38px;

    padding: 8px 14px;
    margin-left: auto;

    font-size: 12px;
  }
}

/* ========================================
   SMALL MOBILE SCREENS
======================================== */

@media (max-width: 380px) {
  .places-heading h1 {
    font-size: 23px;
  }

  .place-body {
    padding: 13px;
  }

  .place-card .place-photo {
    height: 130px;
    min-height: 130px;
  }
}

/* ADMIN-UPLOADED LOCATION PHOTO */

.place-uploaded-photo {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
}
</style>