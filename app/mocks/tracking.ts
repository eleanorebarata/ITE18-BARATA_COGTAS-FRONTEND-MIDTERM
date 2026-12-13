import { fail } from './errors'
import { read, write } from './storage'
import { allPlaces } from './places'
import { driverBookings, findBooking } from './bookings'

const KEY = 'csu_mock_locations'
const PASSENGER_KEY = 'csu_mock_passenger_locations'
type Saved = Record<string, { lat: number; lng: number; updatedAt: string }>
const load = () => read<Saved>(KEY, {})
const loadPassengers = () => read<Saved>(PASSENGER_KEY, {})

function validPoint(body: any) {
  const lat = body?.lat
  const lng = body?.lng
  if (typeof lat !== 'number' || typeof lng !== 'number' || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    throw fail(422, 'VALIDATION', 'Invalid location.')
  }
  return { lat, lng }
}

// ----- Driver shares with the passenger -----
export function setDriverLocation(userId: string, body: any) {
  const { lat, lng } = validPoint(body)
  const hasRide = driverBookings(userId).some(b => b.status === 'Accepted' && b.driver?.id === userId)
  if (!hasRide) {
    throw fail(409, 'NO_ACTIVE_RIDE', 'Location sharing is only available during an accepted ride.')
  }
  const all = load()
  all[userId] = { lat, lng, updatedAt: new Date().toISOString() }
  write(KEY, all)
  return { ok: true }
}

export function stopDriverLocation(userId: string) {
  const all = load()
  delete all[userId]
  write(KEY, all)
  return { ok: true }
}

export function getBookingTracking(userId: string, bookingId: string) {
  const b = findBooking(bookingId)
  if (!b) throw fail(404, 'NOT_FOUND', 'Booking not found.')
  if (b.passengerId && b.passengerId !== userId) throw fail(403, 'FORBIDDEN', 'This is not your booking.')

  const serverNow = new Date().toISOString()
  if (b.status !== 'Accepted' || !b.driver) return { active: false, pickup: null, driver: null, serverNow }

  const place = allPlaces().find(p => p.name === b.pickup)
  const loc = load()[b.driver.id]
  return {
    active: true,
    pickup: place ? { name: place.name, lat: place.lat, lng: place.lng } : null,
    driver: loc ? { lat: loc.lat, lng: loc.lng, updatedAt: loc.updatedAt } : null,
    serverNow
  }
}

// ----- Passenger shares with the driver -----
function ownAcceptedBooking(userId: string, bookingId: string) {
  const b = findBooking(bookingId)
  if (!b) throw fail(404, 'NOT_FOUND', 'Booking not found.')
  if (b.passengerId && b.passengerId !== userId) throw fail(403, 'FORBIDDEN', 'This is not your booking.')
  if (b.status !== 'Accepted') {
    throw fail(409, 'NO_ACTIVE_RIDE', 'Location sharing is only available during an accepted ride.')
  }
  return b
}

export function setPassengerLocation(userId: string, bookingId: string, body: any) {
  const { lat, lng } = validPoint(body)
  ownAcceptedBooking(userId, bookingId)
  const all = loadPassengers()
  all[bookingId] = { lat, lng, updatedAt: new Date().toISOString() }
  write(PASSENGER_KEY, all)
  return { ok: true }
}

export function stopPassengerLocation(userId: string, bookingId: string) {
  const b = findBooking(bookingId)
  if (b && b.passengerId && b.passengerId !== userId) throw fail(403, 'FORBIDDEN', 'This is not your booking.')
  const all = loadPassengers()
  delete all[bookingId]
  write(PASSENGER_KEY, all)
  return { ok: true }
}

// The assigned driver reads the passenger's position for one accepted ride.
export function getPassengerTracking(userId: string, bookingId: string) {
  const b = findBooking(bookingId)
  if (!b) throw fail(404, 'NOT_FOUND', 'Booking not found.')
  if (b.driver?.id !== userId) throw fail(403, 'FORBIDDEN', 'This is not your ride.')

  const serverNow = new Date().toISOString()
  if (b.status !== 'Accepted') return { active: false, pickup: null, passenger: null, serverNow }

  const place = allPlaces().find(p => p.name === b.pickup)
  const loc = loadPassengers()[bookingId]
  return {
    active: true,
    pickup: place ? { name: place.name, lat: place.lat, lng: place.lng } : null,
    passenger: loc ? { lat: loc.lat, lng: loc.lng, updatedAt: loc.updatedAt } : null,
    serverNow
  }
}

// ----- Testing helpers, mock only -----

// Moves the driver 25% closer to the pickup point.
export function devMoveDriver(bookingId: string) {
  const b = findBooking(bookingId)
  if (!b || b.status !== 'Accepted' || !b.driver) {
    throw fail(409, 'NO_ACTIVE_RIDE', 'The booking must be accepted first.')
  }
  const pickup = allPlaces().find(p => p.name === b.pickup)
  if (!pickup) throw fail(404, 'NOT_FOUND', 'Pickup point not found.')

  const all = load()
  const cur = all[b.driver.id] ?? { lat: pickup.lat + 0.006, lng: pickup.lng + 0.006 }
  all[b.driver.id] = {
    lat: cur.lat + (pickup.lat - cur.lat) * 0.25,
    lng: cur.lng + (pickup.lng - cur.lng) * 0.25,
    updatedAt: new Date().toISOString()
  }
  write(KEY, all)
  return { ok: true }
}

// Puts the passenger a few metres from the pickup point.
export function devPassengerNearby(userId: string, bookingId: string) {
  const b = ownAcceptedBooking(userId, bookingId)
  const pickup = allPlaces().find(p => p.name === b.pickup)
  if (!pickup) throw fail(404, 'NOT_FOUND', 'Pickup point not found.')
  const all = loadPassengers()
  all[bookingId] = { lat: pickup.lat + 0.0004, lng: pickup.lng + 0.0004, updatedAt: new Date().toISOString() }
  write(PASSENGER_KEY, all)
  return { ok: true }
}