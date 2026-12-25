import { describe, expect, it } from 'vitest'
import { API_ORIGIN } from './api'
import { playableAudioUrl } from './ttsAudio'

describe('playableAudioUrl', () => {
  it('keeps an already-absolute URL', () => {
    expect(playableAudioUrl('https://api.example.test/api/v1/tts/audio/a.wav')).toBe(
      'https://api.example.test/api/v1/tts/audio/a.wav',
    )
  })

  it('absolutifies a relative synthesis path against the API origin, or keeps it same-origin', () => {
    const path = '/api/v1/tts/audio/tts-zolai-default-abc.wav'
    expect(playableAudioUrl(path)).toBe(API_ORIGIN ? `${API_ORIGIN}${path}` : path)
  })

  it('returns an empty string unchanged', () => {
    expect(playableAudioUrl('  ')).toBe('')
  })

  it('keeps a blob object URL so a cached clip can play without the API origin', () => {
    expect(playableAudioUrl('blob:http://localhost/clip')).toBe('blob:http://localhost/clip')
  })
})
