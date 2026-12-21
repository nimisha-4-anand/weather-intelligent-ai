import type { SelectedLocation } from '../types'

const STORAGE_KEY = 'aether-selected-location'

function isValidStoredLocation(value: unknown): value is SelectedLocation {
  if (typeof value !== 'object' || value === null) return false
  const location = value as Partial<SelectedLocation>
  const details = location.details as Record<string, unknown> | undefined
  return typeof location.name === 'string'
    && (location.status === 'gps' || location.status === 'search')
    && typeof location.latitude === 'number'
    && Number.isFinite(location.latitude)
    && location.latitude >= -90
    && location.latitude <= 90
    && typeof location.longitude === 'number'
    && Number.isFinite(location.longitude)
    && location.longitude >= -180
    && location.longitude <= 180
    && typeof location.source === 'string'
    && typeof location.fetchedAt === 'string'
    && typeof details === 'object'
    && details !== null
    && ['city', 'district', 'state', 'country', 'postalCode'].every(
      (key) => details[key] === undefined || typeof details[key] === 'string',
    )
}

export function loadSelectedLocation(): SelectedLocation | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    return isValidStoredLocation(parsed) ? parsed : null
  } catch {
    return null
  }
}

export function saveSelectedLocation(location: SelectedLocation): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(location))
  } catch {
    // Location selection remains usable when storage is unavailable.
  }
}
