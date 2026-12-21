import { afterEach, describe, expect, it, vi } from 'vitest'
import { detectBrowserLocation } from './locationDetection'

afterEach(() => vi.unstubAllGlobals())

describe('browser location detection', () => {
  it('returns validated browser coordinates', async () => {
    vi.stubGlobal('navigator', {
      geolocation: {
        getCurrentPosition: (
          success: (position: GeolocationPosition) => void,
        ) => success({
          coords: {
            latitude: 19.076,
            longitude: 72.8777,
            accuracy: 25,
          },
        } as GeolocationPosition),
      },
    })

    await expect(detectBrowserLocation()).resolves.toEqual({
      latitude: 19.076,
      longitude: 72.8777,
      accuracy: 25,
    })
  })

  it('reports permission denial as a retryable location error', async () => {
    vi.stubGlobal('navigator', {
      geolocation: {
        getCurrentPosition: (
          _success: (position: GeolocationPosition) => void,
          error: (positionError: GeolocationPositionError) => void,
        ) => error({ code: 1 } as GeolocationPositionError),
      },
    })

    await expect(detectBrowserLocation()).rejects.toMatchObject({
      code: 1,
      message: expect.stringContaining('denied'),
    })
  })

  it('reports unsupported geolocation', async () => {
    vi.stubGlobal('navigator', {})
    await expect(detectBrowserLocation()).rejects.toThrow('not supported')
  })
})
