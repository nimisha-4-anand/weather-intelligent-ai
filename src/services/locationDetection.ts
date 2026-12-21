export type GeolocationResult = {
  latitude: number
  longitude: number
  accuracy: number
}

export class LocationPermissionError extends Error {
  readonly code?: number

  constructor(message: string, code?: number) {
    super(message)
    this.code = code
  }
}

export function detectBrowserLocation(): Promise<GeolocationResult> {
  if (!('geolocation' in navigator)) {
    return Promise.reject(new LocationPermissionError('Geolocation is not supported by this browser.'))
  }

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
          reject(new LocationPermissionError('The browser returned invalid coordinates.'))
          return
        }
        resolve({ latitude, longitude, accuracy })
      },
      (error) => {
        const messages: Record<number, string> = {
          1: 'Location permission was denied. Use manual city search or retry permission.',
          2: 'Your location is currently unavailable. Check device location settings and retry.',
          3: 'Location detection timed out. Retry or use manual city search.',
        }
        reject(new LocationPermissionError(messages[error.code] ?? 'Location detection failed.', error.code))
      },
      {
        enableHighAccuracy: true,
        timeout: 12_000,
        maximumAge: 60_000,
      },
    )
  })
}
