const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8787').replace(/\/$/, '')

async function request<T>(path: string, options?: RequestInit, timeoutMs = 30_000): Promise<T> {
  const controller = new AbortController()
  const timeout = globalThis.setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...options?.headers,
      },
    })
    const body = await response.json().catch(() => null)
    if (!response.ok) {
      const detail = body && typeof body === 'object' && 'detail' in body
        ? String(body.detail)
        : `AETHER API returned ${response.status}`
      throw new Error(detail)
    }
    return body as T
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('The request timed out. Please retry.')
    }
    throw error
  } finally {
    globalThis.clearTimeout(timeout)
  }
}

export type ApiEnvelope = {
  mode: 'demo' | 'live' | 'error' | 'unavailable'
  source: string
  fetched_at: string
  data: unknown
  disclaimer: string
  error?: string
}

export type ChatApiRequest = {
  message: string
  location: {
    latitude: number
    longitude: number
    name: string
    city?: string
    district?: string
    state?: string
    country?: string
    postal_code?: string
  } | null
  context: Record<string, unknown>
  conversation_context: Array<{ role: 'user' | 'model'; content: string }>
  water_station_id?: string
}

export type ChatApiResponse = {
  reply: string
  mode: 'demo' | 'live'
  status: 'demo' | 'success'
  provider_status: 'missing' | 'live'
  model_identifier: string
  source_references: string[]
  source: string
  fetched_at: string
}

export const api = {
  health: () => request<{ ok: boolean; mode: string; timestamp: string }>('/api/health'),
  weather: (latitude: number, longitude: number) =>
    request<ApiEnvelope>(`/api/weather?latitude=${latitude}&longitude=${longitude}`),
  air: (latitude: number, longitude: number) =>
    request<ApiEnvelope>(`/api/air?latitude=${latitude}&longitude=${longitude}`),
  geocode: (query: string) =>
    request<ApiEnvelope>(`/api/geocoding?q=${encodeURIComponent(query)}`),
  reverseGeocode: (latitude: number, longitude: number) =>
    request<ApiEnvelope>(`/api/geocoding/reverse?latitude=${latitude}&longitude=${longitude}`),
  warnings: (latitude: number, longitude: number) =>
    request<ApiEnvelope>(`/api/warnings?latitude=${latitude}&longitude=${longitude}`),
  risk: (payload: Record<string, number | null>) =>
    request<{ level: string; reason: string; rules: string[]; is_official_warning: boolean }>('/api/risk', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  chat: (payload: ChatApiRequest) =>
    request<ChatApiResponse>('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createReport: (payload: Record<string, unknown>) =>
    fetch(`${API_BASE}/api/reports/pdf`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
}
