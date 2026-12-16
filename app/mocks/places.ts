
import type { FareOption, FareRule, Place } from '~/types/api'
import { read, write } from './storage'

const PLACES_KEY = 'csu_mock_places'
const RULES_KEY = 'csu_mock_fare_rules'

// Approved CSU Main Campus locations only.
const seedPlaces: Place[] = [
  {
    id: 'p-gate',
    photo: '/places/gate.jpg',
    name: 'CSU Main Gate',
    description: 'Main entrance of the campus.',
    address: 'CSU Main Campus, Ampayon, Butuan City',
    lat: 8.9552,
    lng: 125.5975,
    active: true
  },
  {
    id: 'p-ccis',
    photo: '/places/ccis.jpg',
    name: 'CCIS Building',
    description: 'Covered waiting area near the computing college.',
    address: 'CCIS Complex, CSU Main Campus',
    lat: 8.956,
    lng: 125.599,
    active: true
  },
  {
    id: 'p-library',
    photo: '/places/library.jpg',
    name: 'University Library',
    description: 'Pickup bay beside the library entrance.',
    address: 'University Library, CSU Main Campus',
    lat: 8.9565,
    lng: 125.5983,
    active: true
  },
  {
    id: 'p-hinang',
    photo: '/places/hinang.jpg',
    name: 'Hinang Building',
    description: 'Engineering Building.',
    address: 'Hinang Building, CSU Main Campus',
    lat: 8.9558,
    lng: 125.598,
    active: true
  }
]

// Exclude Ampayon Terminal from the campus service area.
function isExcludedPlace(place: Place): boolean {
  return (
    place.id === 'p-terminal' ||
    place.name.trim().toLowerCase() === 'ampayon terminal'
  )
}

// Sample numbers. Replace with the real fare table
// from the campus transport office.
const seedRules: FareRule[] = [
  {
    transport: 'Tricycle',
    baseFare: 15,
    perKm: 5,
    range: 5
  },
  {
    transport: 'Bao-bao',
    baseFare: 15,
    perKm: 5,
    range: 5
  }
]

// Load locations while excluding previously saved
// Ampayon Terminal entries.
export const allPlaces = () =>
  read<Place[]>(PLACES_KEY, seedPlaces)
    .filter(p => !isExcludedPlace(p))

// Only active, approved locations are available for booking.
export const activePlaces = () =>
  allPlaces().filter(p => p.active !== false)

// Prevent Ampayon Terminal from being saved again.
export const savePlaces = (list: Place[]) =>
  write(
    PLACES_KEY,
    list.filter(p => !isExcludedPlace(p))
  )

// Fare rules
export const fareRules = () =>
  read<FareRule[]>(RULES_KEY, seedRules)

export const saveFareRules = (list: FareRule[]) =>
  write(RULES_KEY, list)

// Calculate distance between two locations in kilometers.
function km(a: Place, b: Place) {
  const rad = (d: number) => (d * Math.PI) / 180

  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) *
    Math.cos(rad(b.lat)) *
    Math.sin(dLng / 2) ** 2

  return 6371 * 2 * Math.asin(Math.sqrt(h))
}

// Calculate estimated fares and travel duration.
export function fareOptions(
  from: Place,
  to: Place
): FareOption[] {
  const d = km(from, to)
  const minutes = Math.max(3, Math.round(3 + d * 4))

  return fareRules().map((r) => {
    const fare = Math.max(
      r.baseFare,
      Math.round(r.baseFare + d * r.perKm)
    )

    return {
      transport: r.transport,
      fareMin: fare,
      fareMax: fare + r.range,
      minutes:
        r.transport === 'Bao-bao'
          ? minutes + 2
          : minutes
    }
  })
}
