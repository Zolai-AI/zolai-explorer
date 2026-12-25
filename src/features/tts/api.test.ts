import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  TTS_SYNTH_TIMEOUT_MS,
  fetchTtsGenerations,
  fetchTtsVoice,
  fetchTtsVoices,
  synthesizeSpeech,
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
})

afterEach(() => {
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

describe('synthesizeSpeech — POST /api/v1/tts/synthesize', () => {
  it('POSTs the synthesis request and parses the response', async () => {
    fetchMock.mockImplementation(async () =>
      json({
        success: true,
        audio_url: '/api/v1/tts/audio/tts-x.wav',
        duration_seconds: 3.1,
        voice: 'zolai-default',
        language: 'ctd',
      }),
    )

    const res = await synthesizeSpeech({
      text: 'Pasian in leitung a piangsak hi.',
      voice: 'zolai-default',
      language: 'ctd',
      speed: 1.0,
      format: 'wav',
    })

    const [url, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit]
    expect(url).toBe('/api/v1/tts/synthesize')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body as string)).toMatchObject({
      text: 'Pasian in leitung a piangsak hi.',
      voice: 'zolai-default',
      language: 'ctd',
    })
    expect(res.success).toBe(true)
    expect(res.audio_url).toBe('/api/v1/tts/audio/tts-x.wav')
  })

  it('waits out the 85s synthesis window instead of the 15s default', async () => {
    vi.useFakeTimers()
    try {
      let failure: unknown = null
      let settled = false
      fetchMock.mockImplementation(
        async (_url: string, init: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            // Mimic slow CPU synthesis: never resolves on its own, only the
            // request timeout aborts it.
            init.signal?.addEventListener('abort', () => {
              reject(new DOMException('The operation was aborted.', 'AbortError'))
            })
          }),
      )

      synthesizeSpeech({ text: 'x', voice: 'v', language: 'ctd', speed: 1, format: 'wav' }).then(
        () => {
          settled = true
        },
        (err: unknown) => {
          failure = err
          settled = true
        },
      )

      // The old 15s default would have aborted here; the request must still
      // be pending 20s in.
      await vi.advanceTimersByTimeAsync(20_000)
      expect(settled).toBe(false)

      // Past the 85s window it must fail with an honest timeout, not hang.
      await vi.advanceTimersByTimeAsync(TTS_SYNTH_TIMEOUT_MS)
      expect(settled).toBe(true)
      expect(failure).toMatchObject({ kind: 'timeout' })
    } finally {
      vi.useRealTimers()
    }
  })
})
