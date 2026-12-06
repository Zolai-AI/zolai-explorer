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

import { useQuery } from '@tanstack/react-query'
import { apiGet } from '../../lib/api'
import { endpointPath, queryLimitPath } from '../../lib/endpoints'
import {
  TtsGenerationListSchema,
  TtsVoiceListSchema,
  TtsVoiceSchema,
  parseOrThrow,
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
  let path = endpointPath('tts.generations.list')
  if (limit !== undefined) {
    path = queryLimitPath('tts.generations.list', { batch_id: batch_id ?? '' }, limit)
  } else if (batch_id) {
    path += `?batch_id=${encodeURIComponent(batch_id)}`
  }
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
