import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api'
import { reverseGeocode, searchLocations } from './geocoding'

vi.mock('../api', () => ({
  api: {
    geocode: vi.fn(),
    reverseGeocode: vi.fn(),
  },
}))

const envelope = {
  mode: 'live' as const,
  source: 'OpenStreetMap Nominatim',
  fetched_at: '2026-12-18T09:00:00Z',
  data: [],
  disclaimer: 'Geocoding result',
}

describe('geocoding service', () => {
  beforeEach(() => vi.clearAllMocks())

  it('normalizes city, district, state, country and postal code', async () => {
    vi.mocked(api.geocode).mockResolvedValue({
      ...envelope,
      data: [{
        latitude: 19.076,
        longitude: 72.8777,
        name: 'Mumbai',
        city: 'Mumbai',
        district: 'Mumbai',
        state: 'Maharashtra',
        country: 'India',
        postal_code: '400001',
      }],
    })

    const [location] = await searchLocations('Mumbai')
    expect(location).toMatchObject({
      name: 'Mumbai',
      latitude: 19.076,
      longitude: 72.8777,
      details: {
        city: 'Mumbai',
        district: 'Mumbai',
        state: 'Maharashtra',
        country: 'India',
        postalCode: '400001',
      },
    })
  })

  it('filters invalid coordinates', async () => {
    vi.mocked(api.geocode).mockResolvedValue({
      ...envelope,
      data: [{ latitude: 91, longitude: 72.8, name: 'Invalid' }],
    })
    await expect(searchLocations('Invalid')).resolves.toEqual([])
  })

  it('rejects invalid reverse coordinates before API access', async () => {
    await expect(reverseGeocode(91, 72)).rejects.toThrow('Invalid coordinates')
    expect(api.reverseGeocode).not.toHaveBeenCalled()
  })
})
