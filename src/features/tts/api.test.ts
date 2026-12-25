import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createTtsMemoryStore,
  putTtsCache,
  resetTtsCacheMemory,
  setTtsCacheStore,
} from '../../lib/ttsCache'
import {
  fetchSttLanguages,
  fetchSttTranscribe,
  fetchTtsGenerations,
  fetchTtsVoice,
  fetchTtsVoices,
  resolveCachedSpeak,
} from './api'

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

let fetchMock: ReturnType<typeof vi.fn>

beforeEach(() => {
  fetchMock = vi.fn(async () => json({ count: 0, voices: [] }))
  vi.stubGlobal('fetch', fetchMock)
  resetTtsCacheMemory()
  setTtsCacheStore(createTtsMemoryStore())
})

afterEach(() => {
  resetTtsCacheMemory()
  setTtsCacheStore(null)
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('fetchTtsVoices — GET /api/v1/tts/voices', () => {
  it('GETs the voices list with no body', async () => {
    fetchMock.mockImplementation(async () => json({ count: 2, voices: [{ voice_key: 'seed-1', provider: 'piper', provider_voice_id: 'en_US-lessac-medium', is_active: true, legal_status: 'unverified', publishable: false }] }))

    const list = await fetchTtsVoices()

    const [url, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit]
    expect(url).toBe('/api/v1/tts/voices')
    expect(init.method).toBe('GET')
    expect(init.body).toBeUndefined()
    expect(list.count).toBe(2)
    expect(list.voices[0]?.voice_key).toBe('seed-1')
  })
})

describe('fetchTtsVoice — GET /api/v1/tts/voices/{voice_key}', () => {
  it('GETs one voice by key, URL-encoded', async () => {
    fetchMock.mockImplementation(async () => json({ voice_key: 'seed-1', provider: 'piper', provider_voice_id: 'en_US-lessac-medium', style_default: null, is_active: true, legal_status: 'unverified', legal_notes: null, publishable: false }))

    const voice = await fetchTtsVoice('seed-1')

    const [url, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit]
    expect(url).toBe('/api/v1/tts/voices/seed-1')
    expect(init.method).toBe('GET')
    expect(voice.voice_key).toBe('seed-1')
  })

  it('encodes a voice key containing a slash', async () => {
    await fetchTtsVoice('a/b?c')

    const [url] = fetchMock.mock.calls.at(-1) as [string, RequestInit]
    expect(url).toBe('/api/v1/tts/voices/a%2Fb%3Fc')
  })
})

describe('fetchTtsGenerations — GET /api/v1/tts/generations', () => {
  it('GETs the generations log with default limit', async () => {
    fetchMock.mockImplementation(async () => json({ count: 3, generations: [{ id: 1, voice_id: 'seed-1', batch_id: 'batch-1', input_sha256: 'abc', source_ref: null, model: '', api_version: '', style: '', manifest_path: null, created_at: '2026-01-01T00:00:00Z' }] }))

    const list = await fetchTtsGenerations({ limit: 50 })

    const [url, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit]
    expect(url).toBe('/api/v1/tts/generations?limit=50')
    expect(init.method).toBe('GET')
    expect(list.count).toBe(3)
    expect(list.generations[0]?.id).toBe(1)
  })

  it('includes batch_id when provided', async () => {
    await fetchTtsGenerations({ batch_id: 'batch-1', limit: 25 })

    const [url] = fetchMock.mock.calls.at(-1) as [string, RequestInit]
    expect(url).toBe('/api/v1/tts/generations?batch_id=batch-1&limit=25')
  })

  it('omits batch_id when absent', async () => {
    await fetchTtsGenerations({ limit: 10 })

    const [url] = fetchMock.mock.calls.at(-1) as [string, RequestInit]
    expect(url).toBe('/api/v1/tts/generations?limit=10')
    expect(url).not.toContain('batch_id')
  })
})

describe('fetchSttLanguages — GET /api/v1/stt/languages', () => {
  it('keeps service_available from the live payload', async () => {
    fetchMock.mockImplementation(async () =>
      json({
        languages: [
          { code: 'ctd', name: 'Tedim Zolai (ZVS 2018)' },
          { code: 'en', name: 'English' },
          { code: 'my', name: 'Myanmar' },
        ],
        total: 3,
        service_available: false,
      }),
    )

    const list = await fetchSttLanguages()
    const [url, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit]
    expect(url).toBe('/api/v1/stt/languages')
    expect(init.method).toBe('GET')
    expect(list.service_available).toBe(false)
    expect(list.languages).toHaveLength(3)
  })
})

describe('fetchSttTranscribe — POST /api/v1/stt/transcribe', () => {
  it('uploads multipart audio and language, never JSON audio_url', async () => {
    fetchMock.mockImplementation(async () =>
      json({
        text: '',
        language: 'ctd',
        confidence: null,
        service_available: false,
        note: 'STT service not yet wired.',
        audio_url: null,
      }),
    )

    const audio = new Blob(['RIFF'], { type: 'audio/wav' })
    const result = await fetchSttTranscribe({ audio, filename: 'clip.wav', language: 'ctd' })

    const [url, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit]
    expect(url).toBe('/api/v1/stt/transcribe')
    expect(init.method).toBe('POST')
    expect(init.body).toBeInstanceOf(FormData)
    const form = init.body as FormData
    expect(form.get('language')).toBe('ctd')
    expect(form.get('audio')).toBeInstanceOf(Blob)
    expect((init.headers as Record<string, string>)['Content-Type']).toBeUndefined()
    expect(result.service_available).toBe(false)
    expect(result.text).toBe('')
    expect(result.note).toBe('STT service not yet wired.')
  })
})

const SPEAK_INPUT = {
  text: 'pasian',
  voice: 'zolai-default',
  language: 'ctd',
  speed: 1,
  format: 'wav',
}

function wav(): Response {
  return new Response(new Blob(['RIFF'], { type: 'audio/wav' }), {
    status: 200,
    headers: { 'content-type': 'audio/wav' },
  })
}

describe('resolveCachedSpeak', () => {
  it('skips POST /tts/synthesize on a blob cache hit', async () => {
    await putTtsCache(SPEAK_INPUT, {
      audioUrl: '/tts/audio/cached.wav',
      blob: new Blob(['RIFF'], { type: 'audio/wav' }),
      durationSeconds: 0.5,
      remotePlayableUrl: '/tts/audio/cached.wav',
    })

    const resolved = await resolveCachedSpeak(SPEAK_INPUT)

    expect(resolved.success).toBe(true)
    expect(resolved.fromCache).toBe(true)
    expect(resolved.playableUrl).toBe('/tts/audio/cached.wav')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('regenerates when a URL-only cache entry 404s', async () => {
    await putTtsCache(SPEAK_INPUT, {
      audioUrl: '/tts/audio/gone.wav',
      blob: null,
      remotePlayableUrl: '/tts/audio/gone.wav',
    })

    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      const href = String(url)
      if (init?.method === 'POST') {
        return json({
          success: true,
          audio_url: '/tts/audio/fresh.wav',
          duration_seconds: 0.6,
          voice: 'zolai-default',
          language: 'ctd',
        })
      }
      if (href.includes('gone.wav')) return new Response('', { status: 404 })
      if (href.includes('fresh.wav')) return wav()
      return json({ count: 0, voices: [] })
    })

    const resolved = await resolveCachedSpeak(SPEAK_INPUT)

    expect(resolved.success).toBe(true)
    expect(resolved.fromCache).toBe(false)
    expect(resolved.audioUrl).toBe('/tts/audio/fresh.wav')
    const posts = fetchMock.mock.calls.filter((call) => (call[1] as RequestInit | undefined)?.method === 'POST')
    expect(posts).toHaveLength(1)
    expect(String(posts[0]?.[0])).toContain('/tts/synthesize')
  })
})
