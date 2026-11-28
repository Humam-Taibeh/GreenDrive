import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  MAX_SAMPLES,
  MIN_SAMPLES,
  measureRouteAscent,
  pathLengthM,
  resamplePath,
  sampleCountFor,
  sumAscent,
} from './routeElevation'
import type { PathPoint } from './routeElevation'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

/** A short north-going route. Each test uses its own start so the module cache never answers for it. */
const route = (startLat: number): PathPoint[] => [
  { lat: startLat, lng: 35.9 },
  { lat: startLat + 0.02, lng: 35.9 },
]

/** Fake elevation service: `heights(i)` for the i-th requested point. Nothing touches the network. */
function stubElevation(heights: (index: number) => number, status = 200) {
  const fetchMock = vi.fn(async (url: string) => {
    const count = new URL(url).searchParams.get('latitude')!.split(',').length
    return new Response(JSON.stringify({ elevation: Array.from({ length: count }, (_, i) => heights(i)) }), { status })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('path maths', () => {
  it('measures 0.01 degrees of latitude as about 1.11 km', () => {
    expect(pathLengthM([{ lat: 31.9, lng: 35.9 }, { lat: 31.91, lng: 35.9 }])).toBeCloseTo(1112, 0)
  })

  it('keeps the sample count within the service limits', () => {
    expect(sampleCountFor(0)).toBe(MIN_SAMPLES)
    expect(sampleCountFor(1_000_000)).toBe(MAX_SAMPLES)
    expect(MAX_SAMPLES).toBeLessThanOrEqual(100)
  })

  it('resamples evenly and keeps both ends', () => {
    const points = resamplePath(route(31.9), 5)
    expect(points).toHaveLength(5)
    expect(points[0]).toEqual({ lat: 31.9, lng: 35.9 })
    expect(points[4]!.lat).toBeCloseTo(31.92, 8)
    expect(points[2]!.lat).toBeCloseTo(31.91, 8)
  })

  it('returns nothing for a path with no length', () => {
    expect(resamplePath([{ lat: 1, lng: 1 }], 5)).toEqual([])
    expect(resamplePath([{ lat: 1, lng: 1 }, { lat: 1, lng: 1 }], 5)).toEqual([])
  })

  it('adds up climbs, ignores descents and small noise', () => {
    expect(sumAscent([100, 110, 105, 130])).toBe(35)
    expect(sumAscent([100, 101, 99, 102, 100])).toBe(0)
    expect(sumAscent([100])).toBe(0)
  })
})

describe('measureRouteAscent', () => {
  it('sums the climb and then answers repeats from the cache', async () => {
    const fetchMock = stubElevation((i) => 700 + i * 10)
    const first = await measureRouteAscent(route(31.1))
    const again = await measureRouteAscent(route(31.1))
    expect(first).toEqual({ ok: true, ascentM: (MIN_SAMPLES - 1) * 10, samples: MIN_SAMPLES })
    expect(again).toEqual(first)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it.each([
    [429, 'quota'],
    [500, 'error'],
  ])('reports HTTP %i honestly', async (status, reason) => {
    stubElevation(() => 0, status)
    expect(await measureRouteAscent(route(31 + status / 10_000))).toEqual({ ok: false, reason })
  })

  it('never invents a number when the data is incomplete', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ elevation: [1, 2] }))))
    expect(await measureRouteAscent(route(31.2))).toEqual({ ok: false, reason: 'no-data' })
  })

  it('does not throw when the network fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('offline'))))
    expect(await measureRouteAscent(route(31.3))).toEqual({ ok: false, reason: 'error' })
  })
})
