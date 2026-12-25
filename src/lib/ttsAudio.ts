/**
 * Playable TTS audio URLs.
 *
 * Synthesis returns a path such as `/api/v1/tts/audio/….wav`. Production Studio
 * is a different origin from the API, so a relative path would request the
 * Studio host. Local one-port mode uses a relative `VITE_API_BASE`, so the
 * same path is already same-origin and must stay relative (`API_ORIGIN` is
 * then `''`).
 */

import { API_ORIGIN } from './api'

/** Turn a synthesis `audio_url` into a URL the `<audio>` element can load. */
export function playableAudioUrl(audioUrl: string): string {
  const trimmed = audioUrl.trim()
  if (trimmed === '') return trimmed
  if (trimmed.startsWith('blob:')) return trimmed
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (trimmed.startsWith('/')) return API_ORIGIN ? `${API_ORIGIN}${trimmed}` : trimmed
  return trimmed
}
