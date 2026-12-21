import { describe, expect, it } from 'vitest'
import { assessRainRisk } from './risk'

describe('assessRainRisk', () => {
  it('returns severe for both high probability and heavy rainfall', () => {
    expect(assessRainRisk(85, 60)).toBe('Severe')
  })

  it('returns high for elevated probability and meaningful rainfall', () => {
    expect(assessRainRisk(65, 25)).toBe('High')
  })

  it('returns moderate for a single meaningful signal', () => {
    expect(assessRainRisk(45, 0)).toBe('Moderate')
  })

  it('returns low for unavailable or low values', () => {
    expect(assessRainRisk(Number.NaN, 0)).toBe('Low')
    expect(assessRainRisk(10, 2)).toBe('Low')
  })
})
