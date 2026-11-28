import { describe, expect, it } from 'vitest'
import { getBestDepartureTime, jordanGridCO2Factor, simulateRouteAtOffset } from './predictiveTiming'
import type { RouteSnapshot } from './predictiveTiming'
import type { VehicleType } from './vehicleProfiles'

const ROUTE: RouteSnapshot = { distanceKm: 12, durationMin: 20, ascentM: 100, efficiency: 0.92 }
const VEHICLES: VehicleType[] = ['petrol', 'diesel', 'hybrid', 'electric']

describe('jordanGridCO2Factor', () => {
  it('is cleanest at the solar peak and dirtiest in the evening', () => {
    const day = Array.from({ length: 24 }, (_, hour) => jordanGridCO2Factor(hour))
    expect(jordanGridCO2Factor(12)).toBe(Math.min(...day))
    expect(jordanGridCO2Factor(20)).toBe(Math.max(...day))
  })
})

describe('simulateRouteAtOffset', () => {
  it('reports fuel for combustion cars and energy for electric ones', () => {
    const petrol = simulateRouteAtOffset(0, ROUTE, 'petrol', 8, 0)
    const electric = simulateRouteAtOffset(0, ROUTE, 'electric', 8, 0)
    expect(petrol.fuelL).toBeGreaterThan(0)
    expect(petrol.kWhConsumed).toBeNull()
    expect(electric.fuelL).toBeNull()
    expect(electric.kWhConsumed).toBeGreaterThan(0)
  })

  it('moves the departure clock past midnight', () => {
    const late = simulateRouteAtOffset(45, ROUTE, 'petrol', 23, 30)
    expect([late.departureHour, late.departureMinute]).toEqual([0, 15])
  })
})

describe('getBestDepartureTime', () => {
  it.each(VEHICLES)('%s: always returns five options and picks the lowest score', (vehicle) => {
    for (let hour = 0; hour < 24; hour++) {
      const result = getBestDepartureTime(ROUTE, vehicle, hour, 0)
      expect(result.allSims.map((s) => s.offsetMin)).toEqual([0, 15, 30, 45, 60])
      expect(result.bestSim.score).toBe(Math.min(...result.allSims.map((s) => s.score)))
      expect(result.leaveNow).toBe(result.bestOffsetMin === 0)
    }
  })

  it('recommends waiting during the afternoon peak', () => {
    const result = getBestDepartureTime(ROUTE, 'petrol', 17, 0)
    expect(result.bestOffsetMin).toBeGreaterThan(0)
    expect(result.co2SavingPercent).toBeGreaterThan(0)
  })
})
