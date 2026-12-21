export type Page =
  | 'overview'
  | 'weather'
  | 'air'
  | 'water'
  | 'hazards'
  | 'map'
  | 'assistant'
  | 'safety'
  | 'alerts'
  | 'reports'
  | 'settings'

export type RiskLevel = 'Low' | 'Moderate' | 'High' | 'Severe'

export type Hazard = {
  name: string
  level: RiskLevel
  area: string
  window: string
  reason: string
  source: string
  measures: string[]
}

export type LocationStatus = 'gps' | 'search' | 'demo' | 'unavailable'

export type LocationDetails = {
  city?: string
  district?: string
  state?: string
  country?: string
  postalCode?: string
}

export type SelectedLocation = {
  latitude: number
  longitude: number
  name: string
  status: LocationStatus
  source: string
  fetchedAt: string
  details: LocationDetails
}
