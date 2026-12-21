import { api, type ApiEnvelope } from '../api'

export type WeatherForLocation = {
  weather: ApiEnvelope
  air: ApiEnvelope
}

export async function fetchWeatherForLocation(latitude: number, longitude: number): Promise<WeatherForLocation> {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)
    || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    throw new Error('Cannot fetch weather for invalid coordinates.')
  }
  const [weather, air] = await Promise.all([
    api.weather(latitude, longitude),
    api.air(latitude, longitude),
  ])
  return { weather, air }
}
