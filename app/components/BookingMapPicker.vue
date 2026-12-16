<script setup lang="ts">
import 'leaflet/dist/leaflet.css'
import type { Place } from '~/types/api'
//book, home, admin transport
//Leaflet map to choose or pin a pickup point

const props = withDefaults(
  defineProps<{
    places: Place[]
    pickupId: string | null
    destinationId: string | null
    compact?: boolean
  }>(),
  {
    compact: false
  }
)

const emit = defineEmits<{
  select: [id: string]
}>()

const el = ref<HTMLElement>()
const unlocked = ref(false)

let map: any
let L: any
let line: any

let gone = false

let resizeObserver: ResizeObserver | null = null

const markers = new Map<string, any>()


/* =========================================
   MARKER COLORS
========================================= */

function colorFor(id: string) {
  if (id === props.pickupId) {
    return '#1d6b3b'
  }

  if (id === props.destinationId) {
    return '#9b1c1c'
  }

  return props.compact
    ? '#17613d'
    : '#4b5563'
}


/* =========================================
   UPDATE SELECTED PLACES
========================================= */

function redraw() {
  if (!map) return

  for (const p of props.places) {

    markers.get(p.id)?.setStyle({
      color: colorFor(p.id),
      fillColor: colorFor(p.id)
    })

  }

  if (line) {
    line.remove()
    line = null
  }

  const a = props.places.find(
    p => p.id === props.pickupId
  )

  const b = props.places.find(
    p => p.id === props.destinationId
  )

  if (a && b) {

    line = L.polyline(
      [
        [a.lat, a.lng],
        [b.lat, b.lng]
      ],
      {
        color: '#f2b705',
        weight: 4
      }
    ).addTo(map)

  }
}


/* =========================================
   LOCK AND UNLOCK MAP
========================================= */

function applyLock() {
  if (!map) return

  const handlers = [
    map.dragging,
    map.touchZoom,
    map.scrollWheelZoom,
    map.doubleClickZoom,
    map.boxZoom,
    map.keyboard
  ]

  for (const handler of handlers) {

    if (unlocked.value) {
      handler?.enable()
    } else {
      handler?.disable()
    }

  }
}

watch(unlocked, applyLock)


/* =========================================
   FIT CAMPUS LOCATIONS
========================================= */

function fitCampus() {
  if (!map) return

  if (props.places.length) {

    const compactDesktop =
      props.compact &&
      window.matchMedia('(min-width: 1024px)').matches

    map.fitBounds(
      props.places.map(p => [p.lat, p.lng]),
      {
        padding: compactDesktop
          ? [24, 24]
          : [40, 40],

        maxZoom: 18
      }
    )

  } else {

    map.setView(
      [8.9552, 125.5975],
      15
    )

  }
}


/* =========================================
   CREATE CAMPUS MARKERS
========================================= */

function syncMarkers() {
  if (!map || !L) return

  const placeIds = new Set(
    props.places.map(p => p.id)
  )

  for (const [id, marker] of markers) {

    if (!placeIds.has(id)) {
      marker.remove()
      markers.delete(id)
    }

  }

  for (const p of props.places) {

    const existing = markers.get(p.id)

    if (existing) {

      existing.setLatLng([p.lat, p.lng])
      existing.setTooltipContent(p.name)

      continue
    }

    const marker = L.circleMarker(
      [p.lat, p.lng],
      {
        radius: props.compact ? 8 : 11,

        weight: props.compact ? 2 : 3,

        color: colorFor(p.id),

        fillColor: colorFor(p.id),

        fillOpacity: props.compact ? 0.95 : 0.8
      }
    )
      .addTo(map)
      .bindTooltip(p.name)
      .on('click', () => {
        emit('select', p.id)
      })

    markers.set(p.id, marker)

  }

  redraw()
}


/* =========================================
   INITIALIZE MAP
========================================= */

onMounted(async () => {

  const mod: any = await import('leaflet')

  if (gone || !el.value) return

  L = mod.default ?? mod

  map = L.map(el.value, {
    dragging: false,
    touchZoom: false,
    scrollWheelZoom: false,
    doubleClickZoom: false,
    boxZoom: false,
    keyboard: false,
    tap: false
  })


  /* OPENSTREETMAP */

  L.tileLayer(
    'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    {
      maxZoom: 19,

      attribution:
        '&copy; OpenStreetMap contributors'
    }
  ).addTo(map)


  /* CAMPUS LOCATIONS */

  syncMarkers()
  fitCampus()
  applyLock()


  /* RESPONSIVE MAP RESIZING */

  if (typeof ResizeObserver !== 'undefined') {

    resizeObserver = new ResizeObserver(() => {

      if (!map || gone) return

      map.invalidateSize({
        pan: false,
        debounceMoveend: true
      })

    })

    resizeObserver.observe(el.value)

  }

})


/* =========================================
   WATCH SELECTED PLACES
========================================= */

watch(
  () => [props.pickupId, props.destinationId],
  redraw
)

watch(
  () => props.places,
  () => {

    if (!map) return

    syncMarkers()

    if (!unlocked.value) {
      fitCampus()
    }

  },
  {
    deep: true
  }
)


/* =========================================
   CLEANUP
========================================= */

onBeforeUnmount(() => {

  gone = true

  resizeObserver?.disconnect()
  resizeObserver = null

  map?.remove()
  map = null

  markers.clear()

})
</script>

<template>

  <div
    class="map-picker"
    :class="{ 'is-compact': compact }"
  >

    <div class="map-frame">

      <!-- CAMPUS MAP -->

      <div
        ref="el"
        class="campus-map"
        role="application"
        aria-label="Campus map with pickup points"
      />


      <!-- MAP CONTROL -->

      <button
        type="button"
        class="map-lock-button"
        :aria-pressed="unlocked"
        @click="unlocked = !unlocked"
      >
        {{ unlocked ? 'Lock map' : 'Use map' }}
      </button>

    </div>


    <!-- MAP INSTRUCTIONS -->

    <p class="meta map-instructions">

      {{
        unlocked
          ? 'Map is active. Press Lock map to scroll the page again.'
          : 'Press Use map to move and zoom. You can still tap the points.'
      }}

    </p>

  </div>

</template>

<style scoped>

/* =========================================
   DEFAULT MAP
========================================= */

.map-picker {
  display: block;

  width: 100%;
  min-width: 0;

  margin: 0;

  box-sizing: border-box;
}

.map-frame {
  position: relative;

  width: 100%;

  isolation: isolate;
}

.campus-map {
  position: relative;

  width: 100%;

  height: 320px;

  border-radius: 12px;

  overflow: hidden;

  z-index: 0;
}


/* =========================================
   MAP LOCK BUTTON
========================================= */

.map-lock-button {
  position: absolute;

  top: 10px;
  right: 10px;

  z-index: 2;

  display: flex;

  align-items: center;
  justify-content: center;

  min-height: 36px;

  padding: 0 12px;

  color: #17613d;

  background: #ffffff;

  border: 1px solid #dce7df;
  border-radius: 24px;

  font-family: inherit;

  font-weight: 600;

  box-shadow:
    0 1px 4px rgba(0, 0, 0, 0.18);

  cursor: pointer;
}

.map-lock-button:hover {
  background: #f0f7f2;
}

.map-lock-button:focus-visible {
  outline: 2px solid #17613d;
  outline-offset: 2px;
}

.map-instructions {
  margin: 7px 0 0;

  color: #68736d;

  line-height: 1.5;
}


/* =========================================
   PASSENGER DESKTOP HOME MAP
========================================= */

@media (min-width: 1024px) {

  .map-picker.is-compact .campus-map {
    height: clamp(
      155px,
      24dvh,
      235px
    ) !important;

    border-radius: 13px;
  }

  .map-picker.is-compact .map-lock-button {
    min-height: 28px !important;

    padding: 0 11px !important;

    font-size: 11px !important;

    border: 1px solid #c9dbce;
  }

  .map-picker.is-compact .map-instructions {
    margin-top: 7px;

    font-size: 11px !important;
  }

  .map-picker.is-compact
  :deep(.leaflet-control-zoom a) {
    width: 25px;
    height: 25px;

    line-height: 25px;

    font-size: 17px;
  }

  .map-picker.is-compact
  :deep(.leaflet-control-attribution) {
    font-size: 9px;
  }

}


/* =========================================
   SHORT DESKTOP VIEWPORT
========================================= */

@media (min-width: 1024px) and (max-height: 750px) {

  .map-picker.is-compact .campus-map {
    height: clamp(
      150px,
      23dvh,
      190px
    ) !important;
  }

}


/* =========================================
   TABLET
========================================= */

@media (768px <= width < 1024px) {

  .map-picker.is-compact .campus-map {
    height: 290px;
  }

  .map-picker.is-compact .map-instructions {
    font-size: 12px;
  }

}


/* =========================================
   MOBILE
========================================= */

@media (width < 768px) {

  .map-picker.is-compact .campus-map {
    height: 320px;

    border-radius: 14px;
  }

  .map-picker.is-compact .map-lock-button {
    min-height: 34px;

    padding: 0 12px;

    font-size: 13px;
  }

  .map-picker.is-compact .map-instructions {
    font-size: 12px;
  }

}

</style>