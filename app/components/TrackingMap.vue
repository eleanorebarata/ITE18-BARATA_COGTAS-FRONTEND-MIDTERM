<script setup lang="ts">
import 'leaflet/dist/leaflet.css'
import type { LatLng } from '~/types/api'

const props = withDefaults(
  defineProps<{ pickup: LatLng; driver: LatLng | null; mine?: LatLng | null; label?: string }>(),
  { label: 'Driver', mine: null }
)

const el = ref<HTMLElement>()
const unlocked = ref(false)
let map: any
let L: any
let otherMarker: any
let mineMarker: any
let fitKey = ''
let gone = false

// The tip of the pin sits on the location.
function pinFor(color: string) {
  return L.divIcon({
    className: 'tracking-pin',
    html:
      '<svg width="30" height="40" viewBox="0 0 24 32" aria-hidden="true">' +
      `<path d="M12 1C5.9 1 1 5.9 1 12c0 8 11 19 11 19s11-11 11-19C23 5.9 18.1 1 12 1Z" fill="${color}" stroke="#fff" stroke-width="2" />` +
      '<circle cx="12" cy="12" r="4" fill="#fff" /></svg>',
    iconSize: [30, 40],
    iconAnchor: [15, 40],
    tooltipAnchor: [0, -20]
  })
}

function sync() {
  if (!map) return

  if (props.driver) {
    const at = [props.driver.lat, props.driver.lng]
    if (!otherMarker) {
      otherMarker = L.marker(at, { icon: pinFor('#8a1c1c'), title: props.label, alt: props.label })
        .addTo(map)
        .bindTooltip(props.label)
    } else {
      otherMarker.setLatLng(at)
    }
  } else if (otherMarker) {
    otherMarker.remove()
    otherMarker = null
  }

  if (props.mine) {
    const at = [props.mine.lat, props.mine.lng]
    if (!mineMarker) {
      mineMarker = L.marker(at, { icon: pinFor('#1d4ed8'), title: 'You', alt: 'You' })
        .addTo(map)
        .bindTooltip('You')
    } else {
      mineMarker.setLatLng(at)
    }
  } else if (mineMarker) {
    mineMarker.remove()
    mineMarker = null
  }

  // Fit the view the first time and whenever a marker appears or disappears. After that the map can be moved freely.
  const key = `${!!props.driver}-${!!props.mine}`
  if (key !== fitKey) {
    const points: number[][] = [[props.pickup.lat, props.pickup.lng]]
    if (props.driver) points.push([props.driver.lat, props.driver.lng])
    if (props.mine) points.push([props.mine.lat, props.mine.lng])
    if (points.length === 1) map.setView(points[0], 16)
    else map.fitBounds(points, { paddingTopLeft: [40, 60], paddingBottomRight: [40, 40] })
    fitKey = key
  }
}

// A locked map ignores swipes and the mouse wheel, so the page scrolls normally.
function applyLock() {
  if (!map) return
  const handlers = [map.dragging, map.touchZoom, map.scrollWheelZoom, map.doubleClickZoom, map.boxZoom, map.keyboard]
  for (const h of handlers) {
    if (unlocked.value) h?.enable()
    else h?.disable()
  }
}
watch(unlocked, applyLock)

onMounted(async () => {
  const mod: any = await import('leaflet')
  if (gone || !el.value) return
  L = mod.default ?? mod

  map = L.map(el.value, {
    dragging: false, touchZoom: false, scrollWheelZoom: false,
    doubleClickZoom: false, boxZoom: false, keyboard: false, tap: false
  })
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(map)

  L.marker([props.pickup.lat, props.pickup.lng], { icon: pinFor('#1b6b3a'), title: 'Pickup point', alt: 'Pickup point' })
    .addTo(map)
    .bindTooltip('Pickup point')

  sync()
})

watch(() => [props.driver?.lat, props.driver?.lng, props.mine?.lat, props.mine?.lng], sync)

onBeforeUnmount(() => {
  gone = true
  map?.remove()
  map = null
})
</script>

<template>
  <div style="position: relative">
    <div ref="el" style="height: 300px; border-radius: 12px" role="application"
         aria-label="Map showing the pickup point and live locations" />
    <button type="button" :aria-pressed="unlocked"
            style="position: absolute; top: 10px; right: 10px; z-index: 2; min-height: 36px; padding: 0 12px; background: #fff; box-shadow: 0 1px 4px rgba(0, 0, 0, 0.3)"
            @click="unlocked = !unlocked">{{ unlocked ? 'Lock map' : 'Use map' }}</button>
    <p class="meta" style="margin-top: 6px">
      Green: pickup point. <template v-if="mine">Blue: you. </template>Red: {{ label.toLowerCase() }}.
      {{ unlocked ? 'Press Lock map to scroll the page again.' : 'Press Use map to move and zoom.' }}
    </p>
  </div>
</template>
<style scoped>
/* Removes Leaflet's default white box around the pin */
:deep(.tracking-pin) {
  background: none;
  border: none;
}
</style>