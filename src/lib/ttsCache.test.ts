import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  createTtsMemoryStore,
  hydrateTtsCache,
  invalidateTtsCache,
  lookupTtsCache,
  peekCachedBlob,
  peekTtsCache,
  putTtsCache,
  resetTtsCacheMemory,
  setTtsCacheStore,
  ttsCacheKey,
} from './ttsCache'

const BASE = {
  text: 'pasian',
  voice: 'zolai-default',
  language: 'ctd',
  speed: 1,
  format: 'wav',
} as const

beforeEach(() => {
  resetTtsCacheMemory()
  setTtsCacheStore(createTtsMemoryStore())
})

afterEach(() => {
  resetTtsCacheMemory()
  setTtsCacheStore(null)
})

describe('ttsCacheKey', () => {
  it('gives identical normalized params the same key', () => {
    expect(ttsCacheKey(BASE)).toBe(
      ttsCacheKey({
        text: '  pasian  ',
        voice: 'Zolai-Default',
        language: 'CTD',
        speed: 1.0,
        format: 'WAV',
      }),
    )
  })

  it('changes when voice, language, speed or format changes', () => {
    const key = ttsCacheKey(BASE)
    expect(ttsCacheKey({ ...BASE, voice: 'other' })).not.toBe(key)
    expect(ttsCacheKey({ ...BASE, language: 'en' })).not.toBe(key)
    expect(ttsCacheKey({ ...BASE, speed: 1.2 })).not.toBe(key)
    expect(ttsCacheKey({ ...BASE, format: 'mp3' })).not.toBe(key)
    expect(ttsCacheKey({ ...BASE, text: 'gam' })).not.toBe(key)
  })
})

describe('tts cache lookup', () => {
  it('returns a stored clip on hit and undefined on miss', async () => {
    expect(await lookupTtsCache(BASE)).toBeUndefined()

    const blob = new Blob(['RIFF'], { type: 'audio/wav' })
    const stored = await putTtsCache(BASE, {
      audioUrl: '/api/v1/tts/audio/clip.wav',
      blob,
      durationSeconds: 0.4,
      remotePlayableUrl: '/api/v1/tts/audio/clip.wav',
    })

    const hit = await lookupTtsCache({ ...BASE, text: ' pasian ' })
    expect(hit?.key).toBe(stored.key)
    expect(hit?.audioUrl).toBe('/api/v1/tts/audio/clip.wav')
    expect(hit?.blob).toBe(blob)
    expect(peekCachedBlob(BASE)?.playableUrl).toBe('/api/v1/tts/audio/clip.wav')
    expect(peekCachedBlob(BASE)?.blobUrl?.startsWith('blob:')).toBe(true)
  })

  it('treats an invalidated entry as a miss', async () => {
    await putTtsCache(BASE, {
      audioUrl: '/api/v1/tts/audio/clip.wav',
      blob: null,
      remotePlayableUrl: '/api/v1/tts/audio/clip.wav',
    })
    expect(peekTtsCache(BASE)).toBeDefined()

    await invalidateTtsCache(BASE)
    expect(peekTtsCache(BASE)).toBeUndefined()
    expect(await lookupTtsCache(BASE)).toBeUndefined()
  })

  it('hydrates stored clips into memory after a reset of the map', async () => {
    await putTtsCache(BASE, {
      audioUrl: '/api/v1/tts/audio/clip.wav',
      blob: new Blob(['RIFF'], { type: 'audio/wav' }),
      remotePlayableUrl: '/api/v1/tts/audio/clip.wav',
    })
    resetTtsCacheMemory()
    expect(peekTtsCache(BASE)).toBeUndefined()

    await hydrateTtsCache()
    expect(peekCachedBlob(BASE)?.audioUrl).toBe('/api/v1/tts/audio/clip.wav')
  })
})
