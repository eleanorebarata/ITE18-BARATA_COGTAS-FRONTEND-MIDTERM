import { useTrackingService } from '~/services/tracking'

// One GPS watch for the whole page, so every ride card shares the same state.
let watchId: number | null = null
let lastSentAt = 0

export function useDriverSharing() {
  const service = useTrackingService()
  const sharing = useState('driver-sharing', () => false)
  const error = useState('driver-sharing-error', () => '')
  const lastSent = useState<string | null>('driver-sharing-last', () => null)
  const mine = useState<{ lat: number; lng: number } | null>('driver-sharing-mine', () => null)

  function clearWatch() {
    if (watchId !== null && typeof navigator !== 'undefined') navigator.geolocation.clearWatch(watchId)
    watchId = null
  }

  async function push(pos: GeolocationPosition) {
    mine.value = { lat: pos.coords.latitude, lng: pos.coords.longitude }
    const now = Date.now()
    if (now - lastSentAt < SHARE_EVERY_MS) return
    lastSentAt = now
    try {
      await service.send({ lat: pos.coords.latitude, lng: pos.coords.longitude })
      lastSent.value = new Date().toISOString()
      error.value = ''
    } catch (e) {
      const err = toApiError(e)
      error.value = err.message
      if (err.code === 'NO_ACTIVE_RIDE') await stop()
    }
  }

  function onGeoError(e: GeolocationPositionError) {
    if (e.code === 1) {
      error.value = 'Location permission was denied. Allow location access in your browser to share.'
      clearWatch()
      sharing.value = false
      mine.value = null
    } else if (e.code === 2) {
      error.value = 'Your location is unavailable right now.'
    } else {
      error.value = 'Getting your location took too long. Trying again.'
    }
  }

  function start() {
    error.value = ''
    if (!('geolocation' in navigator)) {
      error.value = 'This browser cannot share location.'
      return
    }
    clearWatch()
    sharing.value = true
    lastSentAt = 0
    watchId = navigator.geolocation.watchPosition(push, onGeoError, {
      enableHighAccuracy: true,
      maximumAge: 5000,
      timeout: 15000
    })
  }

  async function stop() {
    clearWatch()
    sharing.value = false
    mine.value = null
    try {
      await service.stop()
    } catch {
      // A failed stop is not fatal: the passenger sees the time of the last update.
    }
  }

  return { sharing, error, lastSent, mine, start, stop }
}