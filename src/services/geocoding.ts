import { api, type ApiEnvelope } from '../api'
import type { LocationDetails, SelectedLocation } from '../types'

export type GeocodedLocation = {
  latitude: number
  longitude: number
  name: string
  details: LocationDetails
  source: string
  fetchedAt: string
}

function isValidCoordinate(latitude: number, longitude: number): boolean {
  return Number.isFinite(latitude)
    && Number.isFinite(longitude)
    && latitude >= -90
    && latitude <= 90
    && longitude >= -180
    && longitude <= 180
}

function normalizeLocation(value: Record<string, unknown>, envelope: ApiEnvelope): GeocodedLocation | null {
  const latitude = Number(value.latitude)
  const longitude = Number(value.longitude)
  if (!isValidCoordinate(latitude, longitude)) return null

  const details = {
    city: typeof value.city === 'string' ? value.city : undefined,
    district: typeof value.district === 'string' ? value.district : undefined,
    state: typeof value.state === 'string' ? value.state : undefined,
    country: typeof value.country === 'string' ? value.country : undefined,
    postalCode: typeof value.postal_code === 'string' ? value.postal_code : undefined,
  }
  const displayName = typeof value.display_name === 'string' ? value.display_name : ''
  const name = details.city
    || (typeof value.name === 'string' ? value.name : '')
    || displayName.split(',')[0]
    || `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`

  return {
    latitude,
    longitude,
    name,
    details,
    source: envelope.source,
    fetchedAt: envelope.fetched_at,
  }
}

export async function searchLocations(query: string): Promise<GeocodedLocation[]> {
  const envelope = await api.geocode(query)
  const values = Array.isArray(envelope.data) ? envelope.data : []
  return values
    .filter((value): value is Record<string, unknown> => typeof value === 'object' && value !== null)
    .map((value) => normalizeLocation(value, envelope))
    .filter((value): value is GeocodedLocation => value !== null)
}

export async function reverseGeocode(latitude: number, longitude: number): Promise<GeocodedLocation> {
  if (!isValidCoordinate(latitude, longitude)) {
    throw new Error('Invalid coordinates received from the browser.')
  }
  const envelope = await api.reverseGeocode(latitude, longitude)
  const value = envelope.data
  if (typeof value !== 'object' || value === null) {
    throw new Error('No reverse-geocoding result was returned.')
  }
  const location = normalizeLocation(value as Record<string, unknown>, envelope)
  if (!location) throw new Error('Reverse geocoding returned invalid coordinates.')
  return location
}

export function createSelectedLocation(
  location: GeocodedLocation,
  status: 'gps' | 'search',
): SelectedLocation {
  return {
    ...location,
    status,
    details: location.details,
  }
}
