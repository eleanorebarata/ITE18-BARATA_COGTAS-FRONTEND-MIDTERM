import { describe, expect, it } from 'vitest'
import { allPlaces, fareOptions } from '../app/mocks/places'

describe('fare estimate', () => {
  const places = allPlaces()
  const [a, b] = places

  it('gives a fare for both transport types', () => {
    const fares = fareOptions(a!, b!)

    expect(fares.map(f => f.transport).sort()).toEqual([
      'Bao-bao',
      'Tricycle'
    ])
  })

  it('never goes below the starting fare, and max is not below min', () => {
    for (const f of fareOptions(a!, b!)) {
      expect(f.fareMin).toBeGreaterThanOrEqual(15)
      expect(f.fareMax).toBeGreaterThanOrEqual(f.fareMin)
    }
  })

  it('a longer trip does not cost less than a shorter one', () => {
    const origin = places[0]!

    const near = {
      ...origin,
      lat: origin.lat + 0.001
    }

    const far = {
      ...origin,
      lat: origin.lat + 0.005
    }

    const nearFares = fareOptions(origin, near)
    const farFares = fareOptions(origin, far)

    for (const nearFare of nearFares) {
      const farFare = farFares.find(
        f => f.transport === nearFare.transport
      )

      expect(farFare).toBeDefined()
      expect(farFare!.fareMin).toBeGreaterThanOrEqual(
        nearFare.fareMin
      )
    }
  })
})