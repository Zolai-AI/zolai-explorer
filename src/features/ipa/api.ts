/**
 * /api/v1/ipa/* endpoints — IPA bridge + word + IPA (transcription) contract.
 *
 * Endpoints are registered in src/lib/endpoints.ts under the ids:
 *   ipa.health              -> GET /ipa/health              (service health check)
 *   ipa.to-zolai            -> POST /ipa/to-zolai           (IPA → Zolai orthography)
 *   ipa.to-ipa              -> POST /ipa/to-ipa             (Zolai → IPA transcription)
 *   ipa.round-trip          -> POST /ipa/round-trip         (IPA → Zolai → IPA round-trip)
 *   ipa.words               -> GET /ipa/words               (list, cursor-paginated, optional q)
 *   ipa.word                -> GET /ipa/word/{word}         (single IPA lookup)
 *   ipa.word.put            -> PUT /ipa/word/{word}         (set/correct IPA — dataset:edit)
 *   ipa.word.from-zolai     -> POST /ipa/word/{word}/from-zolai (generate IPA from Zolai)
 *
 * Paths come from the registry — no path literals here.
 */

import { useMutation, useQuery } from '@tanstack/react-query'
import { apiGet, apiPost, apiPut } from '../../lib/api'
import { endpointPath } from '../../lib/endpoints'
import type {
  IPAWordList,
  IPAWordResponse,
  IPAFromZolaiResponse,
} from '../../lib/schemas'

// ---------------------------------------------------------------------------
// Conversion request/response types (IPA bridge)
// ---------------------------------------------------------------------------

export interface IPAToZolaiRequest {
  ipa: string
  apply_tones?: boolean
}

export interface IPAToZolaiResponse {
  zolai: string
  input: string
  unmapped: string[]
}

export interface ZolaiToIPARequest {
  text: string
  include_tones?: boolean
}

export interface ZolaiToIPAResponse {
  ipa: string
  input: string
  unmapped: string[]
}

export interface RoundTripRequest {
  ipa: string
}

export interface RoundTripResponse {
  ipa: string
  zolai: string
  round_tripped_ipa: string
  is_stable: boolean
}

// ---------------------------------------------------------------------------
// Health
// ---------------------------------------------------------------------------

export interface IPAHealthResponse {
  status: string
  service: string
  version: string
}

export async function fetchIPAHealth(): Promise<IPAHealthResponse> {
  return apiGet<IPAHealthResponse>(endpointPath('ipa.health'), { signal: undefined as any })
}

export function useIPAHealth() {
  return useQuery<IPAHealthResponse>({
    queryKey: ['ipa', 'health'],
    queryFn: fetchIPAHealth,
  })
}

// ---------------------------------------------------------------------------
// Conversion: IPA → Zolai
// ---------------------------------------------------------------------------

export async function fetchIPAToZolai(req: IPAToZolaiRequest): Promise<IPAToZolaiResponse> {
  return apiPost<IPAToZolaiResponse>(endpointPath('ipa.to-zolai'), req)
}

export function useIPAToZolai() {
  return useMutation({
    mutationFn: (req: IPAToZolaiRequest) => fetchIPAToZolai(req),
  })
}

// ---------------------------------------------------------------------------
// Conversion: Zolai → IPA
// ---------------------------------------------------------------------------

export async function fetchZolaiToIPA(req: ZolaiToIPARequest): Promise<ZolaiToIPAResponse> {
  return apiPost<ZolaiToIPAResponse>(endpointPath('ipa.to-ipa'), req)
}

export function useZolaiToIPA() {
  return useMutation({
    mutationFn: (req: ZolaiToIPARequest) => fetchZolaiToIPA(req),
  })
}

// ---------------------------------------------------------------------------
// Round-trip stability check
// ---------------------------------------------------------------------------

export async function fetchIPARoundTrip(req: RoundTripRequest): Promise<RoundTripResponse> {
  return apiPost<RoundTripResponse>(endpointPath('ipa.round-trip'), req)
}

export function useIPARoundTrip() {
  return useMutation({
    mutationFn: (req: RoundTripRequest) => fetchIPARoundTrip(req),
  })
}

// ---------------------------------------------------------------------------
// Per-word IPA storage
// ---------------------------------------------------------------------------

/**
 * GET /ipa/words — list all word + IPA pairs (cursor-paginated, optional q filter).
 */
export function fetchIPAWords(params: { cursor?: string; limit?: number; q?: string } = {}) {
  const path = endpointPath('ipa.words')
  const qs = new URLSearchParams()
  if (params.cursor) qs.set('cursor', params.cursor)
  if (params.limit !== undefined) qs.set('limit', String(params.limit))
  if (params.q) qs.set('q', params.q)
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  return apiGet<IPAWordList>(`${path}${suffix}`, { signal: undefined as any })
}

/**
 * React Query hook: useIPAWords({ cursor, limit, q })
 */
export function useIPAWords(params: { cursor?: string; limit?: number; q?: string } = {}) {
  return useQuery<IPAWordList>({
    queryKey: ['ipa', 'words', params.cursor, params.limit, params.q],
    queryFn: () => fetchIPAWords(params),
    enabled: true,
  })
}

/**
 * GET /ipa/word/{word} — single IPA reading.
 */
export function fetchIPAWord(word: string) {
  return apiGet<IPAWordResponse>(endpointPath('ipa.word', { word }), { signal: undefined as any })
}

/**
 * React Query hook: useIPAWord(word)
 */
export function useIPAWord(word: string) {
  return useQuery<IPAWordResponse>({
    queryKey: ['word', wordKey(word), 'ipa'],
    queryFn: () => fetchIPAWord(word),
    enabled: word.trim().length > 0,
  })
}

/** Lower-cased word used for cache keys and the request path. */
function wordKey(word: string): string {
  return word.trim().toLowerCase()
}

/**
 * PUT /ipa/word/{word} — update (or create-if-absent) a word's IPA.
 */
export async function updateIPAWord(word: string, ipa: string): Promise<IPAWordResponse> {
  return apiPut<IPAWordResponse>(endpointPath('ipa.word.put', { word }), { ipa })
}

/** Mutation hook: update a word's IPA reading. */
export function useUpdateIPAWord() {
  return useMutation({
    mutationFn: ({ word, ipa }: { word: string; ipa: string }) => updateIPAWord(word, ipa),
  })
}

/**
 * POST /ipa/word/{word}/from-zolai — generate IPA via the transliteration bridge.
 */
export async function fetchIPAFromZolai(word: string): Promise<IPAFromZolaiResponse> {
  return apiPost<IPAFromZolaiResponse>(endpointPath('ipa.word.from-zolai', { word }), undefined)
}

/** Mutation hook: generate IPA from a Zolai word via the bridge. */
export function useIPAFromZolai() {
  return useMutation({
    mutationFn: ({ word }: { word: string }) => fetchIPAFromZolai(word),
  })
}
