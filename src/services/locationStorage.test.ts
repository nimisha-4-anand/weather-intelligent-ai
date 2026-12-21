import { beforeEach, describe, expect, it, vi } from 'vitest'
import { loadSelectedLocation, saveSelectedLocation } from './locationStorage'

const values = new Map<string, string>()

beforeEach(() => {
  values.clear()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  })
})

describe('location storage', () => {
  it('persists and restores a validated search-selected location', () => {
    const location = {
      latitude: 19.076,
      longitude: 72.8777,
      name: 'Mumbai',
      status: 'search' as const,
      source: 'OpenStreetMap Nominatim',
      fetchedAt: '2026-12-18T09:00:00Z',
      details: { city: 'Mumbai', state: 'Maharashtra', country: 'India' },
    }
    saveSelectedLocation(location)
    expect(loadSelectedLocation()).toEqual(location)
  })

  it('ignores malformed or old demo coordinates', () => {
    values.set('aether-selected-location', JSON.stringify({
      latitude: 19.076,
      longitude: 72.8777,
      name: 'Mumbai',
      status: 'demo',
      source: 'AETHER sample',
      fetchedAt: '2026-12-18T09:00:00Z',
      details: {},
    }))
    expect(loadSelectedLocation()).toBeNull()
  })

  it('ignores a stored location with missing details', () => {
    values.set('aether-selected-location', JSON.stringify({
      latitude: 19.076,
      longitude: 72.8777,
      name: 'Mumbai',
      status: 'gps',
      source: 'Browser geolocation',
      fetchedAt: '2026-12-18T09:00:00Z',
    }))
    expect(loadSelectedLocation()).toBeNull()
  })
})
