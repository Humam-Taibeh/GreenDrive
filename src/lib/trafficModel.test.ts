import { describe, expect, it } from 'vitest'
import { AMMAN_TRAFFIC_WINDOWS, getDepartureSlots, getTrafficWindow } from './trafficModel'

describe('traffic windows', () => {
  it('cover all 24 hours with no gap or overlap', () => {
    for (let hour = 0; hour < 24; hour++) {
      const matches = AMMAN_TRAFFIC_WINDOWS.filter((w) => hour >= w.hourStart && hour < w.hourEnd)
      expect(matches, `hour ${hour}`).toHaveLength(1)
    }
  })

  it('has both languages for every window', () => {
    for (const w of AMMAN_TRAFFIC_WINDOWS) {
      expect(w.label && w.labelAr && w.advice && w.adviceAr).toBeTruthy()
    }
  })

  it('marks the afternoon peak as the heaviest time', () => {
    const heaviest = Math.max(...AMMAN_TRAFFIC_WINDOWS.map((w) => w.multiplier))
    expect(getTrafficWindow(17).multiplier).toBe(heaviest)
  })
})

describe('getDepartureSlots', () => {
  it('offers now and three later times', () => {
    const slots = getDepartureSlots(20, 1, 9, 15)
    expect(slots.map((s) => [s.hour, s.minute])).toEqual([[9, 15], [9, 45], [10, 15], [10, 45]])
    expect(slots[0]!.label).toBe('Leave now')
    expect(slots[1]!.label).toBe('In 30 min (09:45)')
  })

  it('applies the window multiplier to time and fuel', () => {
    const [now] = getDepartureSlots(20, 1, 8, 0) // morning peak, x1.55
    expect(now).toMatchObject({ adjustedMin: 31, adjustedFuelL: 2.1, tier: 'avoid' })
  })

  it('wraps past midnight', () => {
    const slots = getDepartureSlots(10, 1, 23, 30)
    expect(slots.map((s) => s.hour)).toEqual([23, 0, 0, 1])
  })
})
