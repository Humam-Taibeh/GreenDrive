import { describe, expect, it } from 'vitest'
import { computeRealisticSavingsPercent, estimateFuelLitersFromTerrain } from './elevationFuel'

describe('estimateFuelLitersFromTerrain', () => {
  it('is plain consumption on a flat road', () => {
    expect(estimateFuelLitersFromTerrain({ distanceKm: 100, ascentM: 0, efficiency: 1 })).toBe(8)
  })

  it('adds 0.1% per metre climbed at full penalty', () => {
    expect(estimateFuelLitersFromTerrain({ distanceKm: 100, ascentM: 100, efficiency: 1 })).toBe(8.8)
  })
})

describe('computeRealisticSavingsPercent', () => {
  it('rounds to one decimal', () => {
    expect(computeRealisticSavingsPercent(8, 9)).toBe(11.1)
  })

  it('does not divide by zero', () => {
    expect(computeRealisticSavingsPercent(1, 0)).toBe(0)
  })
})
