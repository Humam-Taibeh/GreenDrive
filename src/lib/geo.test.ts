import { afterEach, describe, expect, it, vi } from 'vitest'
import { reverseGeocodeName, searchPlaces } from './geo'

afterEach(() => vi.unstubAllGlobals())

function stubJson(body: unknown, status = 200) {
  const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('searchPlaces', () => {
  it('does not call the service for a one-letter query', async () => {
    const fetchMock = stubJson({})
    expect(await searchPlaces(' a ')).toEqual([])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('encodes the query and reads coordinates as longitude, latitude', async () => {
    const fetchMock = stubJson({
      features: [
        { geometry: { coordinates: [35.86, 31.98] }, properties: { osm_id: 1, osm_type: 'N', name: 'Example Mall', city: 'Amman' } },
        { geometry: {}, properties: { name: 'No position' } },
      ],
    })
    expect(await searchPlaces('mall & more')).toEqual([
      { id: 'N1-35.86-31.98', title: 'Example Mall', subtitle: 'Amman', lat: 31.98, lng: 35.86 },
    ])
    expect(String(fetchMock.mock.calls[0]![0])).toContain('q=mall%20%26%20more')
  })

  it('reports a failed search', async () => {
    stubJson({}, 503)
    await expect(searchPlaces('amman')).rejects.toThrow('503')
  })
})

describe('reverseGeocodeName', () => {
  it('combines the local name and the city', async () => {
    stubJson({ address: { road: 'Example Street', city: 'Amman' } })
    expect(await reverseGeocodeName(31.95, 35.91)).toBe('Example Street, Amman')
  })

  it('falls back to coordinates when the service fails', async () => {
    stubJson({}, 500)
    expect(await reverseGeocodeName(31.95, 35.91)).toBe('31.95000, 35.91000')
  })
})
