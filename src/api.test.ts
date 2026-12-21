import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from './api'

afterEach(() => vi.unstubAllGlobals())

describe('AETHER chat API', () => {
  it('posts validated location and conversation context to FastAPI', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      reply: 'AETHER answer',
      mode: 'demo',
      status: 'demo',
      provider_status: 'missing',
      model_identifier: 'gemini-2.5-flash',
      source_references: ['AETHER sample snapshot'],
      source: 'AETHER demo safety layer',
      fetched_at: '2026-12-18T09:00:00Z',
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }))
    vi.stubGlobal('fetch', fetchMock)

    const response = await api.chat({
      message: 'Is it safe to travel?',
      location: {
        latitude: 19.076,
        longitude: 72.8777,
        name: 'Mumbai',
        state: 'Maharashtra',
        country: 'India',
      },
      context: { weather: { mode: 'demo' } },
      conversation_context: [{ role: 'user', content: 'Previous question' }],
    })

    expect(response.reply).toBe('AETHER answer')
    expect(fetchMock).toHaveBeenCalledOnce()
    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('http://localhost:8787/api/ai/chat')
    expect(options.method).toBe('POST')
    expect(JSON.parse(String(options.body))).toMatchObject({
      message: 'Is it safe to travel?',
      location: { name: 'Mumbai', latitude: 19.076 },
      conversation_context: [{ role: 'user', content: 'Previous question' }],
    })
  })

  it('returns a meaningful backend error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      detail: 'Gemini API key is invalid or unauthorized.',
    }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    })))

    await expect(api.chat({
      message: 'Question',
      location: null,
      context: {},
      conversation_context: [],
    })).rejects.toThrow('Gemini API key is invalid or unauthorized.')
  })
})
