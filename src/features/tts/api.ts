/**
 * Endpoint bindings for the TTS panel — read-only views of the shared
 * zolai-core TTS registry (`GET /api/v1/tts/*`), member-gated on the server.
 *
 * The `fetch*` functions are plain async transport + parse (exported so the
 * node-env tests can assert method, path and body with a stubbed `fetch`);
 * the hooks are the React Query surface over them.
 *
 * No voice key or batch id is invented here — every value comes from the
 * server payload or from the caller, and the panels render honest empty
 * states when the registry is empty or unreachable.
 */

import { useMutation, useQuery } from '@tanstack/react-query'
import { apiGet, apiPost } from '../../lib/api'
import { clampLimit, endpointPath } from '../../lib/endpoints'
import {
  SttLanguagesSchema,
  SttTranscribeSchema,
  TtsGenerationListSchema,
  TtsVoiceListSchema,
  TtsVoiceSchema,
  parseOrThrow,
  type SttLanguages,
  type SttTranscribe,
  type TtsGenerationList,
  type TtsVoice,
  type TtsVoiceList,
} from '../../lib/schemas'

const VOICES_KEY = ['tts', 'voices'] as const
const GENERATIONS_KEY = ['tts', 'generations'] as const

/** `GET /api/v1/tts/voices` — active registry voices, member-gated. */
export async function fetchTtsVoices(signal?: AbortSignal): Promise<TtsVoiceList> {
  return parseOrThrow(
    TtsVoiceListSchema,
    await apiGet<unknown>(endpointPath('tts.voices.list'), { signal }),
    'tts voices',
  )
}

export function useTtsVoices() {
  return useQuery({
    queryKey: VOICES_KEY,
    queryFn: ({ signal }) => fetchTtsVoices(signal),
  })
}

/** `GET /api/v1/tts/voices/{voice_key}` — one voice; 404 for unknown keys. */
export async function fetchTtsVoice(
  voiceKey: string,
  signal?: AbortSignal,
): Promise<TtsVoice> {
  return parseOrThrow(
    TtsVoiceSchema,
    await apiGet<unknown>(endpointPath('tts.voices.get', { voice_key: voiceKey }), { signal }),
    `tts voice ${voiceKey}`,
  )
}

export function useTtsVoice(voiceKey: string | undefined) {
  return useQuery({
    queryKey: [...VOICES_KEY, voiceKey],
    queryFn: ({ signal }) => (voiceKey ? fetchTtsVoice(voiceKey, signal) : null),
    enabled: !!voiceKey,
  })
}

/** `GET /api/v1/tts/generations` — generation log, newest first. */
export async function fetchTtsGenerations(
  params: { batch_id?: string; limit?: number },
  signal?: AbortSignal,
): Promise<TtsGenerationList> {
  const { batch_id, limit } = params
  const base = endpointPath('tts.generations.list')
  const query = new URLSearchParams()
  if (batch_id) query.set('batch_id', batch_id)
  if (limit !== undefined) {
    query.set('limit', String(clampLimit('tts.generations.list', limit)))
  }
  const path = query.size > 0 ? `${base}?${query.toString()}` : base
  return parseOrThrow(
    TtsGenerationListSchema,
    await apiGet<unknown>(path, { signal }),
    'tts generations',
  )
}

export function useTtsGenerations(batchId: string | undefined, limit: number | undefined) {
  return useQuery({
    queryKey: [...GENERATIONS_KEY, batchId, limit],
    queryFn: ({ signal }) => fetchTtsGenerations({ batch_id: batchId, limit }, signal),
    enabled: limit !== undefined,
  })
}

const STT_LANGUAGES_KEY = ['stt', 'languages'] as const

/** `GET /api/v1/stt/languages` — supported STT languages. */
export async function fetchSttLanguages(signal?: AbortSignal): Promise<SttLanguages> {
  return parseOrThrow(
    SttLanguagesSchema,
    await apiGet<unknown>(endpointPath('stt.languages'), { signal }),
    'stt languages',
  )
}

export function useSttLanguages() {
  return useQuery({
    queryKey: STT_LANGUAGES_KEY,
    queryFn: ({ signal }) => fetchSttLanguages(signal),
  })
}

/** `POST /api/v1/stt/transcribe` — transcribe audio to Zolai text. */
export async function fetchSttTranscribe(
  body: { audio_url?: string; language?: string },
  signal?: AbortSignal,
): Promise<SttTranscribe> {
  return parseOrThrow(
    SttTranscribeSchema,
    await apiPost<SttTranscribe>(endpointPath('stt.transcribe'), body, { signal }),
    'stt transcribe',
  )
}

export function useSttTranscribe() {
  return useMutation({
    mutationFn: (body: { audio_url?: string; language?: string }) =>
      fetchSttTranscribe(body),
  })
}

/* ------------------------------------------------------------------ stt */

// ===== Synthesis (POST /tts/synthesize) =====

export interface SynthesisRequest {
  text: string
  voice: string
  language: string
  speed: number
  format: string
}

export interface SynthesisResponse {
  success: boolean
  audio_url?: string
  duration_seconds?: number
  voice: string
  language: string
  error?: string
}

/**
 * Synthesis window for the TTS Studio Synthesize button. Same reasoning as
 * SPEAK_TIMEOUT_MS in the word feature: MMS-TTS runs on CPU (one sentence
 * ~4-10s, long text grows linearly and the server proxy cuts off at ~90s),
 * so the default 15s request timeout aborted valid requests. 85s stays just
 * under the proxy window for an honest client-side timeout. Measured
 * 2026-12-20 on the deployed API.
 */
export const TTS_SYNTH_TIMEOUT_MS = 85_000

/**
 * Transport: POST /tts/synthesize — plain async parse (exported so the
 * node-env tests can assert method, path and body with a stubbed `fetch`).
 * Synthesis is public (no credential required); the long timeout keeps the
 * request alive through slow CPU inference instead of aborting at 15s.
 */
export async function synthesizeSpeech(
  request: SynthesisRequest,
  signal?: AbortSignal,
): Promise<SynthesisResponse> {
  return apiPost<SynthesisResponse>(
    endpointPath('tts.synthesize'),
    request,
    { signal, timeoutMs: TTS_SYNTH_TIMEOUT_MS },
  )
}
