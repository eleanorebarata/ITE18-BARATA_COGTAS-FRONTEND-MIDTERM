<script setup lang="ts">
import type { FareOption } from '~/types/api'
import { useBookingService } from '~/services/bookings'

definePageMeta({
  middleware: ['auth', 'role'],
  role: 'passenger'
})

const draft = useBookingDraftStore()
const service = useBookingService()

const { data: placesData } = await useAsyncData(
  'places',
  () => service.places()
)

const places = computed(() => placesData.value ?? [])

const fares = ref<FareOption[]>([])
const banner = ref('')
const saving = ref(false)
const loadingFares = ref(false)
const paymentMethod = ref<'cash' | 'online'>('cash')

const errors = reactive({
  pickupAt: '',
  passengers: ''
})

/* =========================================
   BOOKING STEPS
========================================= */

const stepDescription = computed(() => {
  if (draft.step === 1) {
    return 'Choose your pickup, destination, and transport.'
  }

  if (draft.step === 2) {
    return 'Set the date, time, and number of passengers.'
  }

  return 'Review your details and confirm your booking.'
})

let fareRequest = 0

watch(
  () => [draft.pickupId, draft.destinationId],
  async ([from, to]) => {
    const request = ++fareRequest
    const previousTransport = draft.transport

    fares.value = []
    draft.transport = ''
    banner.value = ''
    loadingFares.value = false

    if (!from || !to || from === to) return

    loadingFares.value = true

    try {
      const result = await service.fares(from, to)

      if (request !== fareRequest) return

      fares.value = result

      if (
        result.some(
          f => f.transport === previousTransport
        )
      ) {
        draft.transport = previousTransport
      }
    } catch (e) {
      if (request === fareRequest) {
        banner.value = toApiError(e).message
      }
    } finally {
      if (request === fareRequest) {
        loadingFares.value = false
      }
    }
  },
  { immediate: true }
)

const nameOf = (id: string | null) =>
  places.value.find(p => p.id === id)?.name ?? ''

const selectedFare = computed(() =>
  fares.value.find(
    f => f.transport === draft.transport
  )
)

const step1Ready = computed(() =>
  !!draft.pickupId &&
  !!draft.destinationId &&
  draft.pickupId !== draft.destinationId &&
  !!selectedFare.value &&
  !loadingFares.value
)

function formatFare(fare: FareOption) {
  if (fare.fareMin === fare.fareMax) {
    return `₱${fare.fareMin.toFixed(2)}`
  }

  return `₱${fare.fareMin.toFixed(2)} – ₱${fare.fareMax.toFixed(2)}`
}

function choose(id: string) {
  if (!draft.pickupId || draft.destinationId) {
    draft.pickupId = id
    draft.destinationId = null
  } else if (id !== draft.pickupId) {
    draft.destinationId = id
  }
}

function changeStep(step: 1 | 2 | 3) {
  banner.value = ''
  picker.value = null
  draft.step = step

  if (import.meta.client) {
    window.scrollTo({
      top: 0,
      behavior: 'auto'
    })
  }
}

function toStep2() {
  if (!step1Ready.value) return
  changeStep(2)
}

function toStep3() {
  errors.pickupAt = ''
  errors.passengers = ''

  const when = new Date(draft.pickupAt)

  if (
    !draft.pickupAt ||
    isNaN(when.getTime()) ||
    when.getTime() <= Date.now()
  ) {
    errors.pickupAt =
      'Choose a pickup date and time in the future.'
  }

  const n = Number(draft.passengers)

  if (!Number.isInteger(n) || n < 1 || n > 6) {
    errors.passengers =
      'Passengers must be from 1 to 6.'
  }

  if (errors.pickupAt || errors.passengers) return

  if (!step1Ready.value) {
    changeStep(1)
    banner.value = 'Please select a valid transport.'
    return
  }

  changeStep(3)
}

/* =========================================
   CUSTOM DATE AND TIME PICKER
========================================= */

const picker = ref<'date' | 'time' | null>(null)

const today = ref(new Date())

const calendarYear = ref(today.value.getFullYear())
const calendarMonth = ref(today.value.getMonth())

const selectedDate = ref('')

const selectedHour = ref(12)
const selectedMinute = ref(0)
const selectedPeriod = ref<'AM' | 'PM'>('AM')

const weekdays = [
  'Sun', 'Mon', 'Tue', 'Wed',
  'Thu', 'Fri', 'Sat'
]

const hours = Array.from(
  { length: 12 },
  (_, i) => i + 1
)

const minutes = Array.from(
  { length: 60 },
  (_, i) => i
)

const periods = ['AM', 'PM'] as const

const pad = (n: number) =>
  String(n).padStart(2, '0')

function dateKey(date: Date) {
  return [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate())
  ].join('-')
}

const todayKey = computed(() =>
  dateKey(today.value)
)

const calendarTitle = computed(() =>
  new Date(
    calendarYear.value,
    calendarMonth.value,
    1
  ).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric'
  })
)

const calendarDays = computed(() => {
  const year = calendarYear.value
  const month = calendarMonth.value

  const firstDay = new Date(
    year,
    month,
    1
  ).getDay()

  const totalDays = new Date(
    year,
    month + 1,
    0
  ).getDate()

  const result: {
    key: string
    day: number | null
    disabled: boolean
  }[] = []

  for (let i = 0; i < firstDay; i++) {
    result.push({
      key: `empty-${i}`,
      day: null,
      disabled: true
    })
  }

  for (let day = 1; day <= totalDays; day++) {
    const key = dateKey(
      new Date(year, month, day)
    )

    result.push({
      key,
      day,
      disabled: key < todayKey.value
    })
  }

  return result
})

const canGoPrevious = computed(() => {
  const current =
    calendarYear.value * 12 +
    calendarMonth.value

  const minimum =
    today.value.getFullYear() * 12 +
    today.value.getMonth()

  return current > minimum
})

function moveMonth(amount: number) {
  if (amount < 0 && !canGoPrevious.value) return

  const next = new Date(
    calendarYear.value,
    calendarMonth.value + amount,
    1
  )

  calendarYear.value = next.getFullYear()
  calendarMonth.value = next.getMonth()
}

function openPicker() {
  if (picker.value) {
    picker.value = null
    return
  }

  today.value = new Date()

  const existing = new Date(draft.pickupAt)

  const date =
    draft.pickupAt &&
    !isNaN(existing.getTime()) &&
    existing.getTime() > Date.now()
      ? existing
      : new Date(Date.now() + 30 * 60000)

  selectedDate.value = dateKey(date)

  calendarYear.value = date.getFullYear()
  calendarMonth.value = date.getMonth()

  selectedHour.value = date.getHours() % 12 || 12
  selectedMinute.value = date.getMinutes()

  selectedPeriod.value =
    date.getHours() >= 12 ? 'PM' : 'AM'

  errors.pickupAt = ''
  picker.value = 'date'
}

function selectDate(key: string) {
  if (key < todayKey.value) return
  selectedDate.value = key
}

function openTimePicker() {
  if (!selectedDate.value) return

  picker.value = 'time'
  errors.pickupAt = ''
}

function applyDateTime() {
  let hour = selectedHour.value % 12

  if (selectedPeriod.value === 'PM') {
    hour += 12
  }

  const value =
    `${selectedDate.value}T` +
    `${pad(hour)}:${pad(selectedMinute.value)}`

  const date = new Date(value)

  if (
    isNaN(date.getTime()) ||
    date.getTime() <= Date.now()
  ) {
    errors.pickupAt =
      'Choose a pickup date and time in the future.'

    return
  }

  draft.pickupAt = value
  errors.pickupAt = ''
  picker.value = null
}

const formattedPickup = computed(() => {
  if (!draft.pickupAt) return ''

  const date = new Date(draft.pickupAt)

  if (isNaN(date.getTime())) return ''

  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  })
})

/* =========================================
   TIME WHEELS
========================================= */

const hourWheel = ref<HTMLElement | null>(null)
const minuteWheel = ref<HTMLElement | null>(null)
const periodWheel = ref<HTMLElement | null>(null)

const wheelHeight = 42

function scrollWheel(
  element: HTMLElement | null,
  index: number,
  smooth = true
) {
  element?.scrollTo({
    top: index * wheelHeight,
    behavior: smooth ? 'smooth' : 'auto'
  })
}

watch(picker, async value => {
  if (value !== 'time') return

  await nextTick()

  scrollWheel(
    hourWheel.value,
    selectedHour.value - 1,
    false
  )

  scrollWheel(
    minuteWheel.value,
    selectedMinute.value,
    false
  )

  scrollWheel(
    periodWheel.value,
    selectedPeriod.value === 'AM' ? 0 : 1,
    false
  )
})

function updateWheel(
  event: Event,
  type: 'hour' | 'minute' | 'period'
) {
  const element = event.target as HTMLElement

  const index = Math.round(
    element.scrollTop / wheelHeight
  )

  if (type === 'hour') {
    selectedHour.value =
      Math.min(12, Math.max(1, index + 1))
  }

  if (type === 'minute') {
    selectedMinute.value =
      Math.min(59, Math.max(0, index))
  }

  if (type === 'period') {
    selectedPeriod.value =
      index === 0 ? 'AM' : 'PM'
  }
}

/* =========================================
   CONFIRM BOOKING
========================================= */

async function confirm() {
  if (saving.value) return

  if (!step1Ready.value) {
    changeStep(1)
    banner.value = 'Please select a valid transport.'
    return
  }

  const when = new Date(draft.pickupAt)

  if (
    !draft.pickupAt ||
    isNaN(when.getTime()) ||
    when.getTime() <= Date.now()
  ) {
    changeStep(2)
    errors.pickupAt =
      'Choose a pickup date and time in the future.'
    return
  }

  const passengers = Number(draft.passengers)

  if (
    !Number.isInteger(passengers) ||
    passengers < 1 ||
    passengers > 6
  ) {
    changeStep(2)
    errors.passengers =
      'Passengers must be from 1 to 6.'
    return
  }

  saving.value = true
  banner.value = ''

  try {
    await service.create({
      pickupId: draft.pickupId!,
      destinationId: draft.destinationId!,
      transport: draft.transport,
      pickupAt: when.toISOString(),
      passengers,
      paymentMethod: paymentMethod.value
    })

    draft.reset()

    await navigateTo('/user/bookings')
  } catch (e) {
    const err = toApiError(e)

    banner.value =
      Object.values(err.fields ?? {})[0] ??
      err.message
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <main class="page booking-page">

    <!-- BACK NAVIGATION -->

    <NuxtLink
      to="/user/bookings"
      class="booking-back"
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
        <path d="m12 19-7-7 7-7" />
        <path d="M5 12h14" />
      </svg>

      Back
    </NuxtLink>

    <!-- STEPPER -->

    <div
      class="booking-stepper"
      role="img"
      :aria-label="`Step ${draft.step} of 3`"
    >
      <template v-for="n in 3" :key="n">
        <span
          v-if="n > 1"
          class="step-line"
          :class="{ active: draft.step >= n }"
        />

        <span
          class="step-circle"
          :class="{ active: draft.step >= n }"
        >
          {{ n }}
        </span>
      </template>
    </div>

    <!-- PAGE HEADING -->

    <div class="booking-heading">
      <p class="booking-eyebrow">
        Step {{ draft.step }} of 3
      </p>

      <h1>Book a ride</h1>

      <p class="booking-description">
        {{ stepDescription }}
      </p>
    </div>

    <p
      v-if="banner"
      class="booking-error-banner"
      role="alert"
    >
      {{ banner }}
    </p>

    <!-- =====================================
         STEP 1: PICKUP, DESTINATION, TRANSPORT
    ====================================== -->

    <section
      v-if="draft.step === 1"
      class="booking-step"
    >

      <!-- MAP FIRST -->

      <div class="booking-map-card">
        <ClientOnly>
          <BookingMapPicker
            :places="places"
            :pickup-id="draft.pickupId"
            :destination-id="draft.destinationId"
            @select="choose"
          />

          <template #fallback>
            <div class="map-loading">
              Loading map...
            </div>
          </template>
        </ClientOnly>
      </div>

      <div class="booking-card location-card">

        <!-- PICKUP -->

        <div class="location-field pickup-field">

          <div class="field-icon route-icon">
            <svg
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path
                d="M12 2a8 8 0 0 0-8 8c0 6 8 12 8 12s8-6 8-12a8 8 0 0 0-8-8Z"
              />

              <circle
                cx="12"
                cy="10"
                r="3"
                fill="white"
              />
            </svg>
          </div>

          <div class="field-content">
            <label for="pickup">
              Pickup point
            </label>

            <select
              id="pickup"
              v-model="draft.pickupId"
              class="booking-control"
            >
              <option :value="null">
                Select pickup point
              </option>

              <option
                v-for="p in places"
                :key="p.id"
                :value="p.id"
                :disabled="
                  p.id === draft.destinationId
                "
              >
                {{ p.name }}
              </option>
            </select>
          </div>
        </div>

        <!-- DESTINATION -->

        <div class="location-field">

          <div class="field-icon">
            <svg
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path
                d="M12 2a8 8 0 0 0-8 8c0 6 8 12 8 12s8-6 8-12a8 8 0 0 0-8-8Z"
              />

              <circle
                cx="12"
                cy="10"
                r="3"
                fill="white"
              />
            </svg>
          </div>

          <div class="field-content">
            <label for="destination">
              Destination
            </label>

            <select
              id="destination"
              v-model="draft.destinationId"
              class="booking-control"
            >
              <option :value="null">
                Select destination
              </option>

              <option
                v-for="p in places"
                :key="p.id"
                :value="p.id"
                :disabled="
                  p.id === draft.pickupId
                "
              >
                {{ p.name }}
              </option>
            </select>
          </div>
        </div>

        <!-- TRANSPORT -->

        <div class="location-field transport-field">

          <div class="field-icon">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="m5 11 2-6h10l2 6" />
              <rect
                x="3"
                y="11"
                width="18"
                height="8"
                rx="2"
              />
              <path d="M5 19v2M19 19v2" />
              <path d="M7 15h2M15 15h2" />
            </svg>
          </div>

          <div class="field-content">
            <label for="transport">
              Transport
            </label>

            <select
              id="transport"
              v-model="draft.transport"
              class="booking-control"
              :disabled="
                !fares.length || loadingFares
              "
            >
              <option value="">
                {{
                  loadingFares
                    ? 'Loading transports...'
                    : 'Select transport'
                }}
              </option>

              <option
                v-for="f in fares"
                :key="f.transport"
                :value="f.transport"
              >
                {{ f.transport }} — {{ formatFare(f) }}
              </option>
            </select>

            <p
              v-if="
                !draft.pickupId ||
                !draft.destinationId
              "
              class="field-hint"
            >
              Select your pickup and destination first.
            </p>

            <p
              v-else-if="
                !loadingFares &&
                !fares.length
              "
              class="field-hint"
            >
              No transport options available for this route.
            </p>
          </div>
        </div>

        <!-- ESTIMATED FARE -->

        <div
          v-if="selectedFare"
          class="fare-preview"
        >
          <div>
            <span>Estimated fare</span>

            <small>
              About {{ selectedFare.minutes }} minutes
            </small>
          </div>

          <strong>
            {{ formatFare(selectedFare) }}
          </strong>
        </div>
      </div>

      <div class="booking-actions single-action">
        <button
          type="button"
          class="booking-primary"
          :disabled="!step1Ready"
          @click="toStep2"
        >
          Next
        </button>
      </div>
    </section>

    <!-- =====================================
         STEP 2: DATE, TIME AND PASSENGERS
    ====================================== -->

    <section
      v-else-if="draft.step === 2"
      class="booking-step"
    >

      <div class="booking-card schedule-card">

        <!-- DATE AND TIME -->

        <div class="schedule-field">

          <div class="field-heading">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <rect
                x="3"
                y="5"
                width="18"
                height="16"
                rx="2"
              />
              <path d="M16 3v4M8 3v4M3 10h18" />
            </svg>

            <label for="when">
              Pickup date and time
            </label>
          </div>

          <button
            id="when"
            type="button"
            class="date-trigger"
            :class="{ 'picker-open': !!picker }"
            :aria-expanded="!!picker"
            @click="openPicker"
          >
            <span>
              {{
                formattedPickup ||
                'Select date and time'
              }}
            </span>

            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              aria-hidden="true"
            >
              <rect
                x="3"
                y="5"
                width="18"
                height="16"
                rx="2"
              />
              <path d="M16 3v4M8 3v4M3 10h18" />
            </svg>
          </button>

          <!-- CUSTOM CALENDAR -->

          <div
            v-if="picker === 'date'"
            class="picker-card"
          >
            <div class="calendar-header">

              <button
                type="button"
                class="icon-button"
                aria-label="Previous month"
                :disabled="!canGoPrevious"
                @click="moveMonth(-1)"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="m15 18-6-6 6-6" />
                </svg>
              </button>

              <strong>
                {{ calendarTitle }}
              </strong>

              <button
                type="button"
                class="icon-button"
                aria-label="Next month"
                @click="moveMonth(1)"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="m9 18 6-6-6-6" />
                </svg>
              </button>
            </div>

            <div class="calendar-grid">

              <span
                v-for="day in weekdays"
                :key="day"
                class="weekday"
              >
                {{ day }}
              </span>

              <template
                v-for="day in calendarDays"
                :key="day.key"
              >
                <span
                  v-if="day.day === null"
                  class="calendar-empty"
                />

                <button
                  v-else
                  type="button"
                  class="calendar-day"
                  :class="{
                    selected:
                      selectedDate === day.key,
                    today:
                      todayKey === day.key
                  }"
                  :disabled="day.disabled"
                  :aria-label="day.key"
                  :aria-pressed="
                    selectedDate === day.key
                  "
                  @click="selectDate(day.key)"
                >
                  {{ day.day }}
                </button>
              </template>
            </div>

            <button
              type="button"
              class="booking-primary calendar-next"
              :disabled="!selectedDate"
              @click="openTimePicker"
            >
              Select time

              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M5 12h14" />
                <path d="m12 5 7 7-7 7" />
              </svg>
            </button>
          </div>

          <!-- CUSTOM TIME PICKER -->

          <div
            v-if="picker === 'time'"
            class="picker-card"
          >

            <div class="time-picker-header">
              <strong>Select time</strong>

              <button
                type="button"
                class="icon-button"
                aria-label="Close time picker"
                @click="picker = null"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                >
                  <path d="m6 6 12 12M18 6 6 18" />
                </svg>
              </button>
            </div>

            <div class="time-wheels">

              <div class="wheel-highlight" />

              <!-- HOURS -->

              <div
                ref="hourWheel"
                class="time-wheel"
                aria-label="Hours"
                @scroll.passive="
                  updateWheel($event, 'hour')
                "
              >
                <button
                  v-for="hour in hours"
                  :key="hour"
                  type="button"
                  class="wheel-option"
                  :class="{
                    selected: selectedHour === hour
                  }"
                  :aria-pressed="
                    selectedHour === hour
                  "
                  @click="
                    scrollWheel(hourWheel, hour - 1)
                  "
                >
                  {{ pad(hour) }}
                </button>
              </div>

              <!-- MINUTES -->

              <div
                ref="minuteWheel"
                class="time-wheel"
                aria-label="Minutes"
                @scroll.passive="
                  updateWheel($event, 'minute')
                "
              >
                <button
                  v-for="minute in minutes"
                  :key="minute"
                  type="button"
                  class="wheel-option"
                  :class="{
                    selected:
                      selectedMinute === minute
                  }"
                  :aria-pressed="
                    selectedMinute === minute
                  "
                  @click="
                    scrollWheel(minuteWheel, minute)
                  "
                >
                  {{ pad(minute) }}
                </button>
              </div>

              <!-- AM / PM -->

              <div
                ref="periodWheel"
                class="time-wheel"
                aria-label="AM or PM"
                @scroll.passive="
                  updateWheel($event, 'period')
                "
              >
                <button
                  v-for="(period, index) in periods"
                  :key="period"
                  type="button"
                  class="wheel-option"
                  :class="{
                    selected:
                      selectedPeriod === period
                  }"
                  :aria-pressed="
                    selectedPeriod === period
                  "
                  @click="
                    scrollWheel(periodWheel, index)
                  "
                >
                  {{ period }}
                </button>
              </div>
            </div>

            <div class="picker-actions">

              <button
                type="button"
                class="booking-secondary"
                @click="picker = null"
              >
                Cancel
              </button>

              <button
                type="button"
                class="booking-primary"
                @click="applyDateTime"
              >
                Done
              </button>
            </div>
          </div>

          <small
            v-if="errors.pickupAt"
            class="field-error"
            role="alert"
          >
            {{ errors.pickupAt }}
          </small>
        </div>

        <!-- PASSENGERS -->

        <div class="schedule-field passenger-field">

          <div class="field-heading">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.9" />
              <path d="M16 3.1a4 4 0 0 1 0 7.8" />
            </svg>

            <label for="pax">
              Passengers (1 to 6)
            </label>
          </div>

          <select
            id="pax"
            v-model.number="draft.passengers"
            class="booking-control"
          >
            <option
              v-for="n in 6"
              :key="n"
              :value="n"
            >
              {{ n }}
            </option>
          </select>

          <small
            v-if="errors.passengers"
            class="field-error"
            role="alert"
          >
            {{ errors.passengers }}
          </small>
        </div>
      </div>

      <div class="booking-actions">

        <button
          type="button"
          class="booking-secondary"
          @click="changeStep(1)"
        >
          Back
        </button>

        <button
          type="button"
          class="booking-primary"
          @click="toStep3"
        >
          Next
        </button>
      </div>
    </section>

    <!-- =====================================
         STEP 3: TRIP SUMMARY
    ====================================== -->

    <section
      v-else
      class="booking-step"
    >

      <div class="booking-card summary-card">

        <h2>Trip summary</h2>

        <!-- CONNECTED ROUTE -->

        <div class="summary-route">

          <div class="summary-row route-pickup">

            <div class="summary-icon">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="9" />

                <circle
                  cx="12"
                  cy="12"
                  r="5"
                  fill="currentColor"
                />
              </svg>
            </div>

            <div class="summary-value">
              <span>Pickup</span>
              <strong>
                {{ nameOf(draft.pickupId) }}
              </strong>
            </div>
          </div>

          <div class="summary-row route-destination">

            <div class="summary-icon">
              <svg
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path
                  d="M12 2a8 8 0 0 0-8 8c0 6 8 12 8 12s8-6 8-12a8 8 0 0 0-8-8Z"
                />

                <circle
                  cx="12"
                  cy="10"
                  r="3"
                  fill="white"
                />
              </svg>
            </div>

            <div class="summary-value">
              <span>Destination</span>

              <strong>
                {{ nameOf(draft.destinationId) }}
              </strong>
            </div>
          </div>
        </div>

        <!-- TRANSPORT -->

        <div class="summary-row">

          <div class="summary-icon">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="m5 11 2-6h10l2 6" />
              <rect
                x="3"
                y="11"
                width="18"
                height="8"
                rx="2"
              />
              <path d="M5 19v2M19 19v2" />
              <path d="M7 15h2M15 15h2" />
            </svg>
          </div>

          <div class="summary-value">
            <span>Transport</span>

            <strong>
              {{ draft.transport }}
            </strong>
          </div>

          <span
            v-if="selectedFare"
            class="transport-fare"
          >
            {{ formatFare(selectedFare) }}
          </span>
        </div>

        <!-- DATE AND TIME -->

        <div class="summary-row">

          <div class="summary-icon">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <rect
                x="3"
                y="5"
                width="18"
                height="16"
                rx="2"
              />
              <path d="M16 3v4M8 3v4M3 10h18" />
            </svg>
          </div>

          <div class="summary-value">
            <span>Pickup date and time</span>

            <strong>
              {{ formattedPickup }}
            </strong>
          </div>
        </div>

        <!-- PASSENGERS -->

        <div class="summary-row">

          <div class="summary-icon">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.9" />
              <path d="M16 3.1a4 4 0 0 1 0 7.8" />
            </svg>
          </div>

          <div class="summary-value">
            <span>Passengers</span>

            <strong>
              {{ draft.passengers }}
            </strong>
          </div>
        </div>

        <!-- TOTAL ESTIMATED FARE -->

        <div
          v-if="selectedFare"
          class="summary-fare"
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
            <path d="M20 3h-8L3 12l9 9 9-9V4a1 1 0 0 0-1-1Z" />
            <circle cx="16" cy="8" r="1" />
          </svg>

          <span>Estimated fare</span>

          <strong>
            {{ formatFare(selectedFare) }}
          </strong>
        </div>
      </div>

      <!-- PAYMENT METHOD -->

      <fieldset class="booking-card payment-card">

        <legend class="sr-only">
          Payment method
        </legend>

        <h2>Payment method</h2>

        <label class="payment-option">
          <input
            v-model="paymentMethod"
            type="radio"
            name="payment"
            value="cash"
          />

          <span>Cash to the driver</span>
        </label>

        <label class="payment-option">
          <input
            v-model="paymentMethod"
            type="radio"
            name="payment"
            value="online"
          />

          <span>Online (GCash)</span>
        </label>

        <p
          v-if="paymentMethod === 'online'"
          class="payment-hint"
        >
          After a driver accepts, you will see their
          GCash number and QR code to pay.
        </p>
      </fieldset>

      <!-- CANCELLATION NOTICE -->

      <div class="cancellation-notice">

        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="10" />
          <path d="M12 11v6" />
          <path d="M12 7h.01" />
        </svg>

        <p>
          Cancelling an accepted booking is only
          allowed within 30 minutes after the
          driver accepts it.
        </p>
      </div>

      <!-- CONFIRMATION BUTTONS -->

      <div class="booking-actions">

        <button
          type="button"
          class="booking-secondary"
          :disabled="saving"
          @click="changeStep(2)"
        >
          Back
        </button>

        <button
          type="button"
          class="booking-primary"
          :disabled="saving || !step1Ready"
          @click="confirm"
        >
          {{
            saving
              ? 'Sending...'
              : 'Confirm booking'
          }}
        </button>
      </div>
    </section>
  </main>
</template>

<style scoped>

/* =========================================
   BOOKING DESIGN TOKENS
========================================= */

.booking-page {
  --booking-green: #17613d;
  --booking-green-dark: #104c2e;
  --booking-green-light: #e5f1e8;
  --booking-text: #17251d;
  --booking-muted: #68736d;
  --booking-border: #d7dfd8;

  --title-size: 32px;
  --section-size: 22px;
  --card-title-size: 18px;
  --body-size: 16px;
  --secondary-size: 14px;
  --caption-size: 12px;

  width: 100% !important;
  max-width: 840px !important;

  margin: 0 auto !important;
  padding: 24px 24px 40px !important;

  color: var(--booking-text);

  font-size: var(--body-size);
  line-height: 1.5;

  box-sizing: border-box;
}

.booking-page *,
.booking-page *::before,
.booking-page *::after {
  box-sizing: border-box;
}

.booking-page button,
.booking-page select {
  font-family: inherit;
}

.booking-page button {
  cursor: pointer;
}

.booking-page button:disabled {
  cursor: not-allowed;
}

.booking-page button:focus-visible,
.booking-page select:focus-visible,
.booking-page a:focus-visible {
  outline: 2px solid var(--booking-green);
  outline-offset: 3px;
}

/* =========================================
   BACK LINK
========================================= */

.booking-back {
  display: inline-flex;

  align-items: center;
  gap: 9px;

  margin: 0 0 24px;

  color: var(--booking-green) !important;

  font-size: var(--secondary-size);
  font-weight: 600;

  text-decoration: none !important;
}

.booking-back svg {
  width: 19px;
  height: 19px;

  flex-shrink: 0;
}

/* =========================================
   PROGRESS STEPPER
========================================= */

.booking-stepper {
  display: flex;

  align-items: center;
  justify-content: center;

  margin: 0 auto 26px;
}

.step-circle {
  display: flex;

  align-items: center;
  justify-content: center;

  width: 36px;
  height: 36px;

  border-radius: 50%;

  background: #e4eae5;
  color: var(--booking-green);

  font-size: 15px;
  font-weight: 700;

  flex-shrink: 0;
}

.step-circle.active {
  background: var(--booking-green);
  color: #ffffff;
}

.step-line {
  display: block;

  width: 44px;
  height: 3px;

  background: #e0e7e1;
}

.step-line.active {
  background: var(--booking-green);
}

/* =========================================
   PAGE HEADING
========================================= */

.booking-heading {
  margin-bottom: 24px;
}

.booking-eyebrow {
  margin: 0 0 5px !important;

  color: var(--booking-green);

  font-size: var(--caption-size);
  font-weight: 750;

  letter-spacing: 1px;
  text-transform: uppercase;
}

.booking-heading h1 {
  margin: 0 0 8px !important;

  color: var(--booking-text);

  font-size: var(--title-size) !important;
  font-weight: 750;

  line-height: 1.2;
  letter-spacing: -0.3px;
}

.booking-description {
  margin: 0;

  color: var(--booking-muted);

  font-size: var(--secondary-size);
  line-height: 1.6;
}

/* =========================================
   SHARED CARDS
========================================= */

.booking-step {
  display: flex;
  flex-direction: column;

  gap: 18px;

  min-width: 0;
}

.booking-card {
  width: 100%;
  min-width: 0;

  margin: 0 !important;
  padding: 22px;

  background: #ffffff;

  border: 1px solid #edf0ed;
  border-radius: 18px;

  box-shadow:
    0 5px 20px rgba(25, 60, 40, 0.045);
}

.booking-card h2 {
  margin: 0 0 16px !important;

  color: var(--booking-text);

  font-size: var(--card-title-size) !important;
  font-weight: 700;

  line-height: 1.4;
  letter-spacing: normal;
}

/* =========================================
   MAP
========================================= */

.booking-map-card {
  position: relative;

  width: 100%;
  min-width: 0;

  overflow: hidden;

  border-radius: 18px;

  background: #e5ece5;

  isolation: isolate;
}

.booking-map-card :deep(.leaflet-container) {
  width: 100% !important;
  height: 320px !important;

  border-radius: 18px;
}

.map-loading {
  display: flex;

  align-items: center;
  justify-content: center;

  height: 320px;

  color: var(--booking-muted);
}

/* =========================================
   LOCATION FIELDS
========================================= */

.location-card {
  display: flex;
  flex-direction: column;

  gap: 20px;
}

.location-field {
  position: relative;

  display: grid;

  grid-template-columns: 26px minmax(0, 1fr);

  align-items: start;

  gap: 14px;
}

.field-icon {
  display: flex;

  align-items: center;
  justify-content: center;

  width: 26px;
  height: 26px;

  margin-top: 5px;

  color: var(--booking-green);
}

.field-icon svg {
  width: 25px;
  height: 25px;
}

.pickup-field::after {
  content: "";

  position: absolute;

  top: 36px;
  bottom: -22px;
  left: 12px;

  border-left: 2px dashed #8ab39b;

  pointer-events: none;
}

.field-content {
  min-width: 0;
}

.field-content label,
.field-heading label {
  display: block;

  margin: 0 0 8px !important;

  color: var(--booking-text);

  font-size: var(--secondary-size);
  font-weight: 650;

  line-height: 1.4;
}

.booking-control {
  display: block !important;

  width: 100% !important;
  min-width: 0;

  min-height: 46px;

  margin: 0 !important;
  padding: 10px 12px !important;

  background-color: #ffffff !important;

  color: var(--booking-text) !important;

  border: 1px solid var(--booking-border) !important;
  border-radius: 10px !important;

  font-size: var(--secondary-size) !important;

  box-shadow: none !important;
}

.booking-control:focus {
  border-color: var(--booking-green) !important;
}

.booking-control:disabled {
  background: #f6f8f6 !important;

  color: #849087 !important;

  opacity: 1;
}

.field-hint {
  margin: 7px 0 0;

  color: var(--booking-muted);

  font-size: var(--caption-size);
  line-height: 1.5;
}

/* =========================================
   ESTIMATED FARE
========================================= */

.fare-preview {
  display: flex;

  align-items: center;
  justify-content: space-between;

  gap: 12px;

  padding: 14px;

  background: var(--booking-green-light);

  border-radius: 12px;

  color: var(--booking-green);
}

.fare-preview > div {
  display: flex;
  flex-direction: column;

  gap: 3px;
}

.fare-preview span {
  font-size: var(--secondary-size);
  font-weight: 600;
}

.fare-preview small {
  color: var(--booking-muted);

  font-size: var(--caption-size);
}

.fare-preview strong {
  font-size: 16px;
  font-weight: 750;

  text-align: right;
}

/* =========================================
   DATE AND PASSENGERS
========================================= */

.schedule-card {
  display: flex;
  flex-direction: column;

  gap: 26px;
}

.schedule-field {
  min-width: 0;
}

.field-heading {
  display: flex;

  align-items: center;

  gap: 12px;

  margin-bottom: 12px;
}

.field-heading svg {
  width: 25px;
  height: 25px;

  color: var(--booking-green);

  flex-shrink: 0;
}

.field-heading label {
  margin: 0 !important;
}

.date-trigger {
  display: flex !important;

  align-items: center;
  justify-content: space-between;

  gap: 10px;

  width: 100%;

  min-height: 46px;

  margin: 0 !important;
  padding: 11px 13px !important;

  background: #ffffff !important;

  color: var(--booking-text) !important;

  border: 1px solid var(--booking-border) !important;
  border-radius: 10px !important;

  font-size: var(--secondary-size) !important;
  font-weight: 400 !important;

  text-align: left;

  box-shadow: none !important;
}

.date-trigger.picker-open {
  border-color: var(--booking-green) !important;
}

.date-trigger svg {
  width: 21px;
  height: 21px;

  flex-shrink: 0;
}

/* =========================================
   CUSTOM CALENDAR
========================================= */

.picker-card {
  width: 100%;
  max-width: 420px;

  margin: 12px auto 0;
  padding: 16px;

  background: #ffffff;

  border: 1px solid #e7ece7;
  border-radius: 16px;

  box-shadow:
    0 5px 18px rgba(25, 60, 40, 0.07);
}

.calendar-header,
.time-picker-header {
  display: flex;

  align-items: center;
  justify-content: space-between;

  gap: 8px;

  margin-bottom: 16px;
}

.calendar-header strong,
.time-picker-header strong {
  font-size: 16px;
  font-weight: 700;
}

.icon-button {
  display: flex !important;

  align-items: center;
  justify-content: center;

  width: 32px;
  height: 32px;

  min-height: 0 !important;

  margin: 0 !important;
  padding: 6px !important;

  color: var(--booking-text) !important;

  background: transparent !important;

  border: none !important;
  border-radius: 50% !important;

  box-shadow: none !important;
}

.icon-button svg {
  width: 20px;
  height: 20px;
}

.icon-button:hover {
  background: #eef3ee !important;
}

.icon-button:disabled {
  opacity: 0.3;
}

.calendar-grid {
  display: grid;

  grid-template-columns: repeat(7, minmax(0, 1fr));

  gap: 4px;

  justify-items: center;
}

.weekday {
  display: flex;

  align-items: center;
  justify-content: center;

  height: 28px;

  color: var(--booking-muted);

  font-size: 11px;
  font-weight: 500;
}

.calendar-day,
.calendar-empty {
  width: 100%;
  max-width: 38px;

  aspect-ratio: 1;
}

.calendar-day {
  display: flex !important;

  align-items: center;
  justify-content: center;

  min-height: 0 !important;

  margin: 0 !important;
  padding: 0 !important;

  background: transparent !important;

  color: var(--booking-text) !important;

  border: 1px solid transparent !important;
  border-radius: 50% !important;

  font-size: 13px !important;
  font-weight: 500 !important;

  box-shadow: none !important;
}

.calendar-day:hover:not(:disabled) {
  background: var(--booking-green-light) !important;
}

.calendar-day.today {
  border-color: var(--booking-green) !important;
}

.calendar-day.selected {
  background: var(--booking-green) !important;

  color: #ffffff !important;

  font-weight: 700 !important;
}

.calendar-day:disabled {
  color: #b3bcb5 !important;

  opacity: 1;
}

.calendar-next {
  display: flex;

  align-items: center;
  justify-content: center;

  gap: 12px;

  width: 100%;

  margin-top: 20px !important;
}

.calendar-next svg {
  width: 20px;
  height: 20px;
}

/* =========================================
   SCROLLABLE TIME PICKER
========================================= */

.time-wheels {
  position: relative;

  display: grid;

  grid-template-columns: repeat(3, minmax(0, 1fr));

  height: 210px;

  margin: 8px 0 20px;

  overflow: hidden;
}

.wheel-highlight {
  position: absolute;

  top: 84px;
  left: 0;
  right: 0;

  height: 42px;

  background: var(--booking-green-light);

  border-radius: 10px;

  pointer-events: none;
}

.time-wheel {
  position: relative;

  height: 210px;

  padding: 84px 0;

  overflow-y: auto;
  overflow-x: hidden;

  scroll-snap-type: y mandatory;

  scrollbar-width: none;

  overscroll-behavior: contain;

  -webkit-overflow-scrolling: touch;
}

.time-wheel::-webkit-scrollbar {
  display: none;
}

.wheel-option {
  display: flex !important;

  align-items: center;
  justify-content: center;

  width: 100%;

  height: 42px !important;
  min-height: 42px !important;

  margin: 0 !important;
  padding: 0 !important;

  color: #a0a9a2 !important;

  background: transparent !important;

  border: none !important;
  border-radius: 0 !important;

  font-size: 20px !important;
  font-weight: 600 !important;

  scroll-snap-align: center;

  box-shadow: none !important;
}

.wheel-option.selected {
  color: var(--booking-green) !important;

  font-weight: 750 !important;
}

.picker-actions {
  display: grid;

  grid-template-columns: 1fr 1fr;

  gap: 10px;
}

/* =========================================
   TRIP SUMMARY
========================================= */

.summary-card {
  padding: 22px;
}

.summary-row {
  position: relative;

  display: flex;

  align-items: center;

  gap: 14px;

  min-width: 0;

  padding: 14px 0;

  border-bottom: 1px solid #e9eee9;
}

.summary-icon {
  display: flex;

  align-items: center;
  justify-content: center;

  width: 28px;
  min-width: 28px;

  color: var(--booking-green);
}

.summary-icon svg {
  width: 25px;
  height: 25px;
}

.summary-value {
  display: flex;
  flex-direction: column;

  gap: 3px;

  flex: 1;

  min-width: 0;
}

.summary-value span {
  color: var(--booking-muted);

  font-size: var(--caption-size);
  font-weight: 500;

  line-height: 1.4;
}

.summary-value strong {
  color: var(--booking-text);

  font-size: var(--body-size);
  font-weight: 650;

  line-height: 1.4;

  overflow-wrap: anywhere;
}

.summary-route {
  position: relative;
}

.route-pickup {
  border-bottom: none;
}

.route-pickup::after {
  content: "";

  position: absolute;

  left: 13px;
  top: calc(50% + 16px);
  bottom: -14px;

  border-left: 2px dashed #83ac92;
}

.route-pickup .summary-value {
  padding-bottom: 10px;

  border-bottom: 1px solid #e9eee9;
}

.route-destination {
  padding-top: 2px;
  padding-bottom: 16px;
}

.transport-fare {
  flex-shrink: 0;

  max-width: 45%;

  padding: 6px 10px;

  color: var(--booking-green);

  background: var(--booking-green-light);

  border-radius: 8px;

  font-size: var(--caption-size);
  font-weight: 700;

  text-align: right;
}

.summary-fare {
  display: flex;

  align-items: center;

  gap: 10px;

  margin-top: 12px;
  padding: 14px;

  color: var(--booking-green);

  background: var(--booking-green-light);

  border-radius: 12px;
}

.summary-fare svg {
  width: 24px;
  height: 24px;

  flex-shrink: 0;
}

.summary-fare span {
  flex: 1;

  font-size: var(--secondary-size);
  font-weight: 650;
}

.summary-fare strong {
  font-size: 17px;
  font-weight: 750;

  text-align: right;
}

/* =========================================
   PAYMENT
========================================= */

.payment-card {
  min-inline-size: 0;
}

.payment-option {
  display: flex !important;

  align-items: center;

  gap: 12px;

  margin: 0 !important;
  padding: 10px 0 !important;

  color: var(--booking-text);

  font-size: var(--secondary-size);
  font-weight: 500;

  cursor: pointer;
}

.payment-option input[type="radio"] {
  appearance: auto !important;

  width: 18px !important;
  height: 18px !important;

  margin: 0 !important;
  padding: 0 !important;

  accent-color: var(--booking-green);

  flex-shrink: 0;

  box-shadow: none !important;
}

.payment-hint {
  margin: 6px 0 0 30px;

  color: var(--booking-muted);

  font-size: var(--caption-size);
  line-height: 1.6;
}

/* =========================================
   CANCELLATION NOTICE
========================================= */

.cancellation-notice {
  display: flex;

  align-items: flex-start;

  gap: 12px;

  padding: 14px;

  color: var(--booking-green);

  background: #eaf3eb;

  border-radius: 12px;
}

.cancellation-notice svg {
  width: 21px;
  height: 21px;

  flex-shrink: 0;

  margin-top: 1px;
}

.cancellation-notice p {
  margin: 0;

  font-size: var(--secondary-size);
  line-height: 1.6;
}

/* =========================================
   BUTTONS
========================================= */

.booking-actions {
  display: grid;

  grid-template-columns: 1fr 2fr;

  gap: 12px;

  margin-top: 4px;
}

.single-action {
  grid-template-columns: 1fr;
}

.booking-primary,
.booking-secondary {
  display: flex !important;

  align-items: center;
  justify-content: center;

  min-height: 46px;

  margin: 0;
  padding: 12px 18px !important;

  border-radius: 999px !important;

  font-family: inherit;

  font-size: var(--secondary-size) !important;
  font-weight: 650 !important;

  line-height: 1.4;

  text-align: center;

  box-shadow: none !important;

  transition:
    background 0.2s ease,
    opacity 0.2s ease;
}

.booking-primary {
  color: #ffffff !important;

  background: var(--booking-green) !important;

  border: 1px solid var(--booking-green) !important;
}

.booking-primary:hover:not(:disabled) {
  background: var(--booking-green-dark) !important;
}

.booking-secondary {
  color: var(--booking-green) !important;

  background: #ffffff !important;

  border: 1px solid #91b6a0 !important;
}

.booking-secondary:hover:not(:disabled) {
  background: var(--booking-green-light) !important;
}

.booking-primary:disabled,
.booking-secondary:disabled {
  opacity: 0.5;
}

/* =========================================
   VALIDATION
========================================= */

.booking-error-banner {
  margin: 0 0 16px;
  padding: 12px 14px;

  color: #9b1c1c;

  background: #fbeaea;

  border-radius: 10px;

  font-size: var(--secondary-size);
}

.field-error {
  display: block;

  margin-top: 8px;

  color: #9b1c1c;

  font-size: var(--caption-size);
}

.sr-only {
  position: absolute;

  width: 1px;
  height: 1px;

  padding: 0;

  overflow: hidden;

  clip: rect(0, 0, 0, 0);

  white-space: nowrap;

  border: 0;
}

/* =========================================
   DESKTOP AND TABLET
========================================= */

@media (min-width: 768px) {

  .booking-page {
    padding-top: 24px !important;
  }

  .booking-card {
    padding: 24px;
  }

  .booking-actions {
    grid-template-columns: 130px 220px;

    justify-content: end;
  }

  .single-action {
    grid-template-columns: 220px;
  }

  .booking-map-card :deep(.leaflet-container),
  .map-loading {
    height: 340px !important;
  }

  .summary-row {
    padding-top: 16px;
    padding-bottom: 16px;
  }

  .route-destination {
    padding-top: 4px;
  }
}

/* =========================================
   MOBILE
========================================= */

@media (width < 768px) {

  .booking-page {
    --title-size: 28px;
    --section-size: 20px;
    --card-title-size: 18px;

    --body-size: 15px;
    --secondary-size: 14px;
    --caption-size: 12px;

    max-width: none !important;

    padding:
      0 16px
      calc(24px + env(safe-area-inset-bottom))
      !important;
  }

  /* FULL-WIDTH GREEN BACK HEADER */

  .booking-back {
    display: flex;

    align-items: center;

    width: calc(100% + 32px);

    min-height: 58px;

    margin: 0 -16px 22px !important;
    padding: 16px 20px;

    background: var(--booking-green);

    color: #ffffff !important;

    font-size: 15px;
    font-weight: 600;
  }

  .booking-stepper {
    margin-bottom: 24px;
  }

  .step-circle {
    width: 34px;
    height: 34px;

    font-size: 15px;
  }

  .step-line {
    width: 38px;
  }

  .booking-heading {
    margin-bottom: 20px;
  }

  .booking-description {
    font-size: 15px;
  }

  .booking-step {
    gap: 14px;
  }

  .booking-card {
    padding: 16px;

    border-radius: 16px;
  }

  /* MOBILE MAP */

  .booking-map-card {
    border-radius: 16px;
  }

  .booking-map-card :deep(.leaflet-container),
  .map-loading {
    height: 210px !important;

    border-radius: 16px;
  }

  /* LOCATION FIELDS */

  .location-card {
    gap: 18px;
  }

  .location-field {
    grid-template-columns: 25px minmax(0, 1fr);

    gap: 12px;
  }

  .field-icon {
    width: 25px;
    height: 25px;
  }

  .field-icon svg {
    width: 24px;
    height: 24px;
  }

  .booking-control {
    min-height: 44px;

    font-size: 16px !important;
  }

  .pickup-field::after {
    bottom: -20px;
  }

  /* SCHEDULE */

  .schedule-card {
    gap: 24px;
  }

  .field-heading {
    gap: 10px;
  }

  .date-trigger {
    min-height: 44px;

    font-size: 16px !important;
  }

  .picker-card {
    padding: 12px;

    border-radius: 14px;
  }

  .calendar-grid {
    gap: 2px;
  }

  .calendar-day {
    max-width: 36px;
  }

  /* SUMMARY */

  .summary-card h2,
  .payment-card h2 {
    margin-bottom: 10px !important;
  }

  .summary-row {
    gap: 12px;

    padding: 12px 0;
  }

  .route-destination {
    padding-top: 2px;
  }

  .summary-value strong {
    font-size: 15px;
  }

  .summary-fare {
    padding: 12px 10px;

    gap: 8px;
  }

  .summary-fare strong {
    font-size: 15px;
  }

  .summary-fare span {
    font-size: 13px;
  }

  .transport-fare {
    padding: 6px 8px;

    font-size: 11px;
  }

  /* BUTTONS */

  .booking-actions {
    grid-template-columns: 1fr 1.9fr;

    gap: 10px;

    margin-top: 6px;
  }

  .single-action {
    grid-template-columns: 1fr;
  }

  .booking-primary,
  .booking-secondary {
    min-height: 48px;

    font-size: 15px !important;
  }

  .cancellation-notice p {
    font-size: 13px;
  }
}

/* =========================================
   SMALL MOBILE DEVICES
========================================= */

@media (max-width: 360px) {

  .booking-page {
    padding-left: 12px !important;
    padding-right: 12px !important;
  }

  .booking-back {
    width: calc(100% + 24px);

    margin-left: -12px !important;
    margin-right: -12px !important;
  }

  .booking-card {
    padding: 12px;
  }

  .picker-card {
    padding: 8px;
  }

  .booking-primary,
  .booking-secondary {
    padding-left: 10px !important;
    padding-right: 10px !important;

    font-size: 13px !important;
  }

  .summary-row {
    gap: 9px;
  }
}
</style>