/**
 * Endpoint bindings for the Dictionary panel.
 *
 * Reads are public (GET /api/v1/dictionary/*), writes are admin-only
 * (POST/PUT/DELETE /api/v1/dictionary/*). All endpoints are paginated with
 * limit/offset — no unbounded lists.
 */

import { useMutation, useQuery } from '@tanstack/react-query'
import { apiGet, apiPost, apiPut, apiDelete } from '../../lib/api'
import { clampLimit, endpointPath, queryLimitPath } from '../../lib/endpoints'
import {
  DictionaryEntrySchema,
  DictionaryListSchema,
  parseOrThrow,
  type DictionaryEntry,
  type DictionaryList,
} from '../../lib/schemas'

/** Default page size for dictionary list/search. */
export const DEFAULT_DICTIONARY_LIMIT = 20
export const DICTIONARY_LIMIT_CHOICES = [10, 20, 50, 100] as const

/** Lower-cased word used for cache keys and the request path. */
export function dictionaryKey(word: string): string {
  return word.trim().toLowerCase()
}

/** GET /api/v1/dictionary/word/{word} — public exact Zolai headword lookup. */
export function useDictionaryWord(word: string, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ['dictionary', 'word', dictionaryKey(word)],
    queryFn: async ({ signal }): Promise<DictionaryEntry> =>
      parseOrThrow(
        DictionaryEntrySchema,
        await apiGet<unknown>(endpointPath('dictionary.word', { word }), { signal }),
        'dictionary word',
      ),
    enabled: (options.enabled ?? true) && word.trim().length > 0,
  })
}

/** GET /api/v1/dictionary/list — public paginated dictionary list. */
export function useDictionaryList(
  limit: number = DEFAULT_DICTIONARY_LIMIT,
  offset: number = 0,
  options: { enabled?: boolean } = {},
) {
  const effective = clampLimit('dictionary.list', limit)
  return useQuery({
    queryKey: ['dictionary', 'list', effective, offset],
    queryFn: async ({ signal }): Promise<DictionaryList> => {
      const base = queryLimitPath('dictionary.list', {}, effective)
      const query = new URLSearchParams({ offset: String(offset) })
      const url = `${base}&${query.toString()}`
      return parseOrThrow(
        DictionaryListSchema,
        await apiGet<unknown>(url, { signal }),
        'dictionary list',
      )
    },
    enabled: options.enabled ?? true,
  })
}

/** GET /api/v1/dictionary/search?q=...&dir=...&limit=&offset= — public search. */
export function useDictionarySearch(
  q: string,
  dir: 'zo-en' | 'en-zo' | 'both' = 'both',
  limit: number = DEFAULT_DICTIONARY_LIMIT,
  offset: number = 0,
  options: { enabled?: boolean } = {},
) {
  const effective = clampLimit('dictionary.search', limit)
  return useQuery({
    queryKey: ['dictionary', 'search', q, dir, effective, offset],
    queryFn: async ({ signal }): Promise<DictionaryList> => {
      const base = endpointPath('dictionary.search')
      const query = new URLSearchParams({ q, dir, limit: String(effective), offset: String(offset) })
      const url = `${base}?${query.toString()}`
      return parseOrThrow(
        DictionaryListSchema,
        await apiGet<unknown>(url, { signal }),
        'dictionary search',
      )
    },
    enabled: (options.enabled ?? true) && q.trim().length > 0,
  })
}

/** POST /api/v1/dictionary/add — admin: add a dictionary entry. */
export function useDictionaryAdd() {
  return useMutation({
    mutationFn: async (body: {
      zolai: string
      english: string
      english_clean?: string
      myanmar?: string
      pos?: string
      source?: string
    }): Promise<{ success: boolean; id: number; word: string; review_status: string }> =>
      apiPost<{ success: boolean; id: number; word: string; review_status: string }>(
        endpointPath('dictionary.add'),
        body,
      ),
  })
}

/** PUT /api/v1/dictionary/{id} — admin: update a dictionary entry. */
export function useDictionaryUpdate() {
  return useMutation({
    mutationFn: async (body: {
      id: number
      english?: string
      english_clean?: string
      myanmar?: string
      pos?: string
      review_status?: string
      ipa?: string
    }): Promise<{ success: boolean; id: number; updated: string[] }> =>
      apiPut<{ success: boolean; id: number; updated: string[] }>(
        endpointPath('dictionary.update', { id: String(body.id) }),
        body,
      ),
  })
}

/** DELETE /api/v1/dictionary/{id} — admin: soft-delete a dictionary entry. */
export function useDictionaryDelete() {
  return useMutation({
    mutationFn: async (id: number): Promise<{ success: boolean; id: number; review_status: string }> =>
      apiDelete<{ success: boolean; id: number; review_status: string }>(
        endpointPath('dictionary.delete', { id: String(id) }),
      ),
  })
}
