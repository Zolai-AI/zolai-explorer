/**
 * Endpoint bindings for the Word panel: the entry itself + 6 sub-resources.
 *
 * Paths come from the registry in `src/lib/endpoints.ts` — no literal route
 * string lives here, so the Links page, the README and the actual calls cannot
 * drift apart. Each sub-resource carries the server-side `limit` in its query
 * key, so changing the page size refetches instead of paging a cached array.
 */

import { useMutation, useQuery } from '@tanstack/react-query'
import { apiPost, apiGet } from '../../lib/api'
import { clampLimit, endpointPath, queryLimitPath, type EndpointId } from '../../lib/endpoints'
import {
  WordCollocationsSchema,
  WordContextsSchema,
  WordEvidenceSchema,
  WordFormsSchema,
  WordMorphologySchema,
  WordPatternsSchema,
  WordRelatedSchema,
  WordSchema,
  parseOrThrow,
  type Word,
  type WordCollocations,
  type WordContexts,
  type WordEvidence,
  type WordForms,
  type WordMorphology,
  type FillAllWords,
  type WordPatterns,
  type WordRelated,
} from '../../lib/schemas'

/**
 * Choices offered by the limit control. `forms/contexts/collocations/patterns`
 * are capped at 100 server-side, `evidence` at 200, `related` at 50, so each
 * tab exposes only values the server will accept.
 */
export const WORD_LIMIT_CHOICES = [10, 20, 50, 100] as const
export const EVIDENCE_LIMIT_CHOICES = [10, 20, 50, 100, 200] as const
export const RELATED_LIMIT_CHOICES = [10, 12, 20, 50] as const
export const DEFAULT_WORD_LIMIT = 20
export const DEFAULT_EVIDENCE_LIMIT = 50
export const DEFAULT_RELATED_LIMIT = 12

/** Limit choices for one sub-resource tab (evidence / related have own ceilings). */
export function wordLimitChoices(sub: WordSubResource): readonly number[] {
  if (sub === 'evidence') return EVIDENCE_LIMIT_CHOICES
  if (sub === 'related') return RELATED_LIMIT_CHOICES
  return WORD_LIMIT_CHOICES
}

/** Server default `limit` for one sub-resource tab. */
export function defaultWordLimit(sub: WordSubResource): number {
  if (sub === 'evidence') return DEFAULT_EVIDENCE_LIMIT
  if (sub === 'related') return DEFAULT_RELATED_LIMIT
  return DEFAULT_WORD_LIMIT
}

/** Clamp to one of the offered choices, falling back to that route's default. */
export function coerceWordLimit(raw: unknown, sub: WordSubResource = 'contexts'): number {
  const id = SUB_RESOURCE_ENDPOINT[sub]
  const choices = wordLimitChoices(sub)
  const fallback = defaultWordLimit(sub)
  const parsed = typeof raw === 'number' ? raw : Number.parseInt(String(raw ?? ''), 10)
  if (!Number.isFinite(parsed)) return fallback
  const clamped = clampLimit(id, parsed)
  return choices.includes(clamped) ? clamped : fallback
}

/** Lower-cased word used for cache keys and the request path. */
export function wordKey(word: string): string {
  return word.trim().toLowerCase()
}

export function useWord(word: string, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ['word', wordKey(word)],
    queryFn: async ({ signal }): Promise<Word> =>
      parseOrThrow(
        WordSchema,
        await apiGet<unknown>(endpointPath('word.entry', { word }), { signal }),
        'word',
      ),
    enabled: (options.enabled ?? true) && word.trim().length > 0,
  })
}

export function useWordForms(word: string, limit: number = DEFAULT_WORD_LIMIT) {
  const effective = clampLimit('word.forms', limit)
  return useQuery({
    queryKey: ['word', wordKey(word), 'forms', effective],
    queryFn: async ({ signal }): Promise<WordForms> =>
      parseOrThrow(
        WordFormsSchema,
        await apiGet<unknown>(queryLimitPath('word.forms', { word }, effective), { signal }),
        'word forms',
      ),
    enabled: word.trim().length > 0,
  })
}

export function useWordContexts(word: string, limit: number = DEFAULT_WORD_LIMIT) {
  const effective = clampLimit('word.contexts', limit)
  return useQuery({
    queryKey: ['word', wordKey(word), 'contexts', effective],
    queryFn: async ({ signal }): Promise<WordContexts> =>
      parseOrThrow(
        WordContextsSchema,
        await apiGet<unknown>(queryLimitPath('word.contexts', { word }, effective), { signal }),
        'word contexts',
      ),
    enabled: word.trim().length > 0,
  })
}

export function useWordCollocations(word: string, limit: number = DEFAULT_WORD_LIMIT) {
  const effective = clampLimit('word.collocations', limit)
  return useQuery({
    queryKey: ['word', wordKey(word), 'collocations', effective],
    queryFn: async ({ signal }): Promise<WordCollocations> =>
      parseOrThrow(
        WordCollocationsSchema,
        await apiGet<unknown>(queryLimitPath('word.collocations', { word }, effective), { signal }),
        'word collocations',
      ),
    enabled: word.trim().length > 0,
  })
}

export function useWordPatterns(word: string, limit: number = DEFAULT_WORD_LIMIT) {
  const effective = clampLimit('word.patterns', limit)
  return useQuery({
    queryKey: ['word', wordKey(word), 'patterns', effective],
    queryFn: async ({ signal }): Promise<WordPatterns> =>
      parseOrThrow(
        WordPatternsSchema,
        await apiGet<unknown>(queryLimitPath('word.patterns', { word }, effective), { signal }),
        'word patterns',
      ),
    enabled: word.trim().length > 0,
  })
}

export function useWordEvidence(word: string, limit: number = DEFAULT_EVIDENCE_LIMIT) {
  const effective = clampLimit('word.evidence', limit)
  return useQuery({
    queryKey: ['word', wordKey(word), 'evidence', effective],
    queryFn: async ({ signal }): Promise<WordEvidence> =>
      parseOrThrow(
        WordEvidenceSchema,
        await apiGet<unknown>(queryLimitPath('word.evidence', { word }, effective), { signal }),
        'word evidence',
      ),
    enabled: word.trim().length > 0,
  })
}

export function useWordRelated(word: string, limit: number = DEFAULT_RELATED_LIMIT) {
  const effective = clampLimit('word.related', limit)
  return useQuery({
    queryKey: ['word', wordKey(word), 'related', effective],
    queryFn: async ({ signal }): Promise<WordRelated> =>
      parseOrThrow(
        WordRelatedSchema,
        await apiGet<unknown>(queryLimitPath('word.related', { word }, effective), { signal }),
        'word related',
      ),
    enabled: word.trim().length > 0,
  })
}

export function useWordMorphology(word: string) {
  return useQuery({
    queryKey: ['word', wordKey(word), 'morphology'],
    queryFn: async ({ signal }): Promise<WordMorphology> =>
      parseOrThrow(
        WordMorphologySchema,
        await apiGet<unknown>(endpointPath('word.morphology', { word }), { signal }),
        'word morphology',
      ),
    enabled: word.trim().length > 0,
  })
}

/** Input for POST /word/fill-all — the endpoint takes no body today. */
export type FillAllWordsInput = {}

/** Response from POST /word/fill-all — per-word breakdowns for every distinct word. */
export type FillAllWordsResponse = FillAllWords

/** Transport: POST /word/fill-all — no path literal, no body, uses the registry. */
export async function fillAllWords(): Promise<FillAllWordsResponse> {
  return apiPost<FillAllWordsResponse>(endpointPath('word.fillAll'), undefined)
}

/** Mutation hook: run the morphology analyzer over all distinct words. */
export function useFillAllWords() {
  return useMutation({
    mutationFn: fillAllWords,
  })
}

/**
 * Read hook: every distinct dictionary headword.
 *
 * Tries the static canonical headword list first (`/wordlists/az-headwords-canonical.json`),
 * which ships pre-generated from `canonical_words` — no server-side morphology
 * analysis, so the A–Z browser renders in milliseconds instead of waiting on
 * `POST /word/fill-all`. Falls back to `fillAllWords` if the static file is
 * unavailable (e.g. a deploy that hasn't rsynced it yet). Results are cached
 * by react-query (10 min stale) so the list loads once per session.
 */
export function useWordList(options: { staleTimeMs?: number } = {}) {
  return useQuery({
    queryKey: ['word', 'all'],
    queryFn: async () => {
      try {
        const res = await fetch('/wordlists/az-headwords-canonical.json')
        if (res.ok) {
          const data = await res.json()
          if (
            data &&
            typeof data === 'object' &&
            'letters' in data &&
            data.letters !== null
          ) {
            const letters = data.letters as Record<
              string,
              { count: number; words: string[] }
            >
            const words = Object.values(letters)
              .flatMap((letter) => letter.words ?? [])
              .filter((w): w is string => typeof w === 'string' && w.length > 0)
            return [...new Set(words)].sort((a, b) => a.localeCompare(b))
          }
        }
      } catch {
        // Fall through to fillAllWords below.
      }
      const response = await fillAllWords()
      return extractHeadwords(response)
    },
    staleTime: options.staleTimeMs ?? 10 * 60_000,
    gcTime: 30 * 60_000,
  })
}

/** Extract unique, sorted headwords from a `fillAllWords` response. Pure. */
export function extractHeadwords(response: FillAllWordsResponse): string[] {
  const words = (response.results ?? [])
    .map((m) => String(m.word ?? '').trim())
    .filter((w) => w.length > 0)
  return [...new Set(words)].sort((a, b) => a.localeCompare(b))
}

/** Payload for speaking a single word via TTS. */
export type SpeakWordInput = {
  text: string
  voice?: string
  language?: string
  speed?: number
  format?: string
}

/** Response from POST /tts/synthesize. */
export type SpeakWordResponse = {
  success: boolean
  audio_url?: string
  duration_seconds?: number
  voice: string
  language: string
  error?: string
}

/**
 * Synthesis window for the word/IPA speak buttons. The default 15s request
 * timeout aborted perfectly valid requests: MMS-TTS runs on CPU, so a single
 * word can take ~5-15s (longer on a cold model load) and the server proxy
 * cuts requests off at ~90s. 85s stays just under that proxy window so the
 * client reports an honest timeout instead of an opaque gateway error.
 * Measured 2026-12-20 on the deployed API: one sentence ~4-10s, 1,500 chars
 * ~195s (that length exceeds any window; the UI warns about it).
 */
export const SPEAK_TIMEOUT_MS = 85_000

/** Transport: POST /tts/synthesize — no path literal, uses the registry. */
export async function speakWord(input: SpeakWordInput): Promise<SpeakWordResponse> {
  return apiPost<SpeakWordResponse>(
    endpointPath('tts.synthesize'),
    {
      text: input.text,
      voice: input.voice ?? 'zolai-default',
      language: input.language ?? 'ctd',
      speed: input.speed ?? 1.0,
      format: input.format ?? 'wav',
    },
    { timeoutMs: SPEAK_TIMEOUT_MS },
  )
}

/** Mutation hook: speak a word and receive a playable audio URL. */
export function useWordSpeak() {
  return useMutation({
    mutationFn: speakWord,
  })
}

export type WordSubResource =
  | 'contexts'
  | 'collocations'
  | 'patterns'
  | 'evidence'
  | 'forms'
  | 'related'
  | 'morphology'

/** Registry id per sub-resource tab — the limit control clamps through it. */
export const SUB_RESOURCE_ENDPOINT: Record<WordSubResource, EndpointId> = {
  contexts: 'word.contexts',
  collocations: 'word.collocations',
  patterns: 'word.patterns',
  evidence: 'word.evidence',
  forms: 'word.forms',
  related: 'word.related',
  morphology: 'word.morphology',
}

/** Sub-resource tabs that expose a server-side limit control. */
export const LIMITED_WORD_SUB_RESOURCES = [
  'contexts',
  'collocations',
  'patterns',
  'evidence',
  'forms',
  'related',
] as const satisfies readonly WordSubResource[]

export const WORD_SUB_RESOURCES: { key: WordSubResource; label: string; hint: string }[] = [
  {
    key: 'contexts',
    label: 'Contexts',
    hint: 'GET /word/{w}/contexts — parallel Bible verses (limit in the query string)',
  },
  {
    key: 'collocations',
    label: 'Collocations',
    hint: 'GET /word/{w}/collocations — PMI pairs (limit in the query string)',
  },
  {
    key: 'patterns',
    label: 'Patterns',
    hint: 'GET /word/{w}/patterns — observed grammar patterns (limit in the query string)',
  },
  {
    key: 'evidence',
    label: 'Evidence',
    hint: 'GET /word/{w}/evidence — tiered provenance, capped at 200',
  },
  {
    key: 'forms',
    label: 'Forms',
    hint: 'GET /word/{w}/forms — observed surface forms (limit in the query string)',
  },
  {
    key: 'related',
    label: 'Related',
    hint: 'GET /word/{w}/related — same-family then same-POS neighbours, capped at 50',
  },
  {
    key: 'morphology',
    label: 'Morphology',
    hint: 'GET /word/{w}/morphology — agglutinative breakdown (prefix, stem, suffix, root, POS)',
  },
]
