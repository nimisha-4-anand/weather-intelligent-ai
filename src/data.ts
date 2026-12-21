import type { Hazard } from './types'

export const demoLocation = {
  name: 'Mumbai, Maharashtra',
  coordinates: '19.0760° N, 72.8777° E',
  time: 'Friday, 18 December · 09:23 IST',
  freshness: 'Demo snapshot · 09:20 IST',
}

export const demoWeather = {
  temperature: 29,
  feelsLike: 32,
  condition: 'Partly cloudy',
  humidity: 72,
  pressure: 1011,
  visibility: 8,
  windSpeed: 18,
  windDirection: 'SW',
  gusts: 26,
  precipitation: 0,
  cloudCover: 42,
  uvIndex: 7,
  dewPoint: 23,
  sunrise: '06:52',
  sunset: '18:08',
}

export const hourly = [
  { time: '10 AM', temp: 29, rain: 10 },
  { time: '11 AM', temp: 30, rain: 12 },
  { time: '12 PM', temp: 31, rain: 18 },
  { time: '1 PM', temp: 32, rain: 22 },
  { time: '2 PM', temp: 32, rain: 28 },
  { time: '3 PM', temp: 31, rain: 32 },
  { time: '4 PM', temp: 30, rain: 25 },
]

export const week = [
  { day: 'Today', icon: 'partly', high: 32, low: 24, rain: 22 },
  { day: 'Sat', icon: 'rain', high: 30, low: 23, rain: 68 },
  { day: 'Sun', icon: 'rain', high: 29, low: 23, rain: 74 },
  { day: 'Mon', icon: 'cloud', high: 30, low: 24, rain: 40 },
  { day: 'Tue', icon: 'sun', high: 32, low: 24, rain: 12 },
  { day: 'Wed', icon: 'sun', high: 33, low: 25, rain: 8 },
  { day: 'Thu', icon: 'partly', high: 31, low: 24, rain: 18 },
]

export const hazards: Hazard[] = [
  {
    name: 'Heavy rainfall',
    level: 'Moderate',
    area: 'Mumbai metropolitan area',
    window: 'Saturday–Sunday',
    reason: 'Demo forecast indicates an elevated rain probability. This is not an official warning.',
    source: 'Open-Meteo demo context',
    measures: ['Keep drainage paths clear', 'Avoid low-lying roads', 'Charge devices'],
  },
  {
    name: 'Thunderstorm',
    level: 'Low',
    area: 'Selected location',
    window: 'No specific window',
    reason: 'No verified thunderstorm signal in the demo snapshot.',
    source: 'Demo data only',
    measures: ['Avoid open areas during thunder', 'Unplug sensitive devices'],
  },
]
