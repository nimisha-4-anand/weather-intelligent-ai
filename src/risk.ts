import type { RiskLevel } from './types'

export const assessRainRisk = (rainProbability: number, rainfallMm: number): RiskLevel => {
  if (!Number.isFinite(rainProbability) || !Number.isFinite(rainfallMm)) return 'Low'
  if (rainProbability >= 80 && rainfallMm >= 50) return 'Severe'
  if (rainProbability >= 60 && rainfallMm >= 20) return 'High'
  if (rainProbability >= 40 || rainfallMm >= 10) return 'Moderate'
  return 'Low'
}
