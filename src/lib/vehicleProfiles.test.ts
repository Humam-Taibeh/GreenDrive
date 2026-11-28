import { beforeEach, describe, expect, it, vi } from 'vitest'
import { JORDAN_CONSTANTS } from '../config/greenDriveConfig'
import { VEHICLE_PROFILES, calculateTrafficWaste, computeTripEmissions, projectYearlyImpact } from './vehicleProfiles'
import type { VehicleType } from './vehicleProfiles'

const VEHICLES: VehicleType[] = ['petrol', 'diesel', 'hybrid', 'electric']

beforeEach(() => {
  // the development-only audit table is noise in test output
  vi.spyOn(console, 'table').mockImplementation(() => {})
})

describe('computeTripEmissions on a flat road', () => {
  it('petrol: 100 km at 7.5 L/100 km', () => {
    const trip = computeTripEmissions(100, 0, 1, 'petrol')
    expect(trip.fuelLiters).toBe(7.5)
    expect(trip.co2Kg).toBeCloseTo(7.5 * JORDAN_CONSTANTS.CO2_PETROL_INTENSITY_KG_L, 4)
    expect(trip.costJOD).toBeCloseTo(7.5 * JORDAN_CONSTANTS.PETROL90_PRICE_JOD, 2)
    expect(trip.label).toBe('7.50 L')
  })

  it('diesel uses the diesel price and CO2 factor', () => {
    const trip = computeTripEmissions(100, 0, 1, 'diesel')
    expect(trip.fuelLiters).toBe(6)
    expect(trip.co2Kg).toBeCloseTo(6 * JORDAN_CONSTANTS.CO2_DIESEL_INTENSITY_KG_L, 4)
    expect(trip.costJOD).toBeCloseTo(6 * JORDAN_CONSTANTS.DIESEL_PRICE_JOD, 2)
  })

  it('electric reports energy, not litres', () => {
    const trip = computeTripEmissions(100, 0, 1, 'electric')
    expect(trip.fuelLiters).toBeNull()
    expect(trip.label).toBe('18.00 kWh')
    expect(trip.co2Kg).toBeCloseTo(18 * JORDAN_CONSTANTS.CO2_GRID_INTENSITY_KG_KWH, 4)
    expect(trip.costJOD).toBeCloseTo(18 * JORDAN_CONSTANTS.EV_KWH_COST_JOD, 2)
  })

  it('gives the same cost as text and as a number', () => {
    const trip = computeTripEmissions(37, 120, 1, 'hybrid')
    expect(trip.costJODStr).toBe(trip.costJOD.toFixed(2))
  })
})

describe('computeTripEmissions and climbing', () => {
  it('adds exactly the climb energy for a petrol car', () => {
    // mass x g x height, at 34.2 MJ per litre and 25% engine efficiency
    const climbLitres = (1550 * 9.80665 * 200) / 1_000_000 / 34.2 / 0.25
    const trip = computeTripEmissions(10, 200, 1, 'petrol')
    expect(trip.fuelLiters).toBeCloseTo(0.75 + climbLitres, 3)
  })

  it.each(VEHICLES)('%s: a climb never costs less than a flat road', (vehicle) => {
    const flat = computeTripEmissions(10, 0, 1, vehicle)
    const hill = computeTripEmissions(10, 300, 1, vehicle)
    expect(hill.co2Kg).toBeGreaterThan(flat.co2Kg)
    expect(hill.costJOD).toBeGreaterThanOrEqual(flat.costJOD)
  })

  it('treats a negative ascent as flat', () => {
    expect(computeTripEmissions(10, -50, 1, 'petrol')).toEqual(computeTripEmissions(10, 0, 1, 'petrol'))
  })

  it('never computes less than 100 metres of driving', () => {
    expect(computeTripEmissions(0, 0, 1, 'petrol')).toEqual(computeTripEmissions(0.1, 0, 1, 'petrol'))
  })

  it('ignores the legacy efficiency argument', () => {
    expect(computeTripEmissions(20, 80, 0.1, 'diesel')).toEqual(computeTripEmissions(20, 80, 0.9, 'diesel'))
  })
})

describe('vehicle profiles', () => {
  it.each(VEHICLES)('%s has either a fuel basis or an electric basis, never both', (vehicle) => {
    const profile = VEHICLE_PROFILES[vehicle]
    const fuel = [profile.baseLPer100km, profile.co2PerLitre, profile.fuelPriceJOD]
    const electric = [profile.kWhPerKm, profile.co2PerKWh, profile.electricityPriceJOD]
    const [used, unused] = vehicle === 'electric' ? [electric, fuel] : [fuel, electric]
    used.forEach((value) => expect(value).toBeGreaterThan(0))
    unused.forEach((value) => expect(value).toBeNull())
  })
})

describe('calculateTrafficWaste', () => {
  it('is nothing when there is no delay', () => {
    expect(calculateTrafficWaste(20, 20, 'petrol')).toBeNull()
    expect(calculateTrafficWaste(15, 20, 'petrol')).toBeNull()
  })

  it('prices one hour of idling for a petrol car', () => {
    const waste = calculateTrafficWaste(90, 30, 'petrol')
    expect(waste).toMatchObject({ delayMin: 60, volume: 1.2 })
    expect(waste?.jod).toBeCloseTo(1.2 * JORDAN_CONSTANTS.PETROL90_PRICE_JOD, 6)
  })
})

describe('projectYearlyImpact', () => {
  it('projects one trip over 250 days', () => {
    expect(projectYearlyImpact(0.4, 0.84)).toEqual({ jod: '100', co2: '210.0', trees: 10 })
  })
})
