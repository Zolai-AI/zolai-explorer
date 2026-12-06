/**
 * /api/v1/ipa/* endpoints — word + IPA (transcription) contract.
 *
 * Endpoints are registered in src/lib/endpoints.ts under the ids:
 *   ipa.words              -> GET /ipa/words            (list, cursor-paginated, optional q)
 *   ipa.word               -> GET /ipa/word/{word}      (single IPA lookup)
 *   ipa.word.from-zolai    -> POST /ipa/word/{word}/from-zolai (generate IPA from Zolai)
 *   PUT /ipa/word/{word}   -> update a word's IPA (handled by updateIPAWord)
 *
 * Paths come from the registry — no path literals here.
 */

import { useMutation, useQuery } from '@tanstack/react-query'
import { apiGet, apiPost } from '../../lib/api'
import { endpointPath, type EndpointId } from '../../lib/endpoints'
import {
  IPAWordList,
  IPAWordPair,
  IPAWordRequest,
  IPAWordResponse,
  IPAFromZolaiRequest,
  IPAFromZolaiResponse,
} from '../../lib/schemas'

/**
 * GET /ipa/words — list all word + IPA pairs (cursor-paginated, optional q filter).
 */
export function fetchIPAWords(params: { cursor?: string; limit?: number; q?: string } = {}) {
  return apiGet<IPAWordList>(endpointPath('ipa.words'), {
    signal: undefined as any,
    query: { cursor: params.cursor, limit: params.limit, q: params.q },
  })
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
  return apiPost<IPAWordResponse>(endpointPath('ipa.word', { word }), { ipa })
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
