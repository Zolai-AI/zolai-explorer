/**
 * Endpoint bindings for the Search panel.
 *
 * GET /api/v1/search — public word search. Paginated with limit/offset.
 */

import { useQuery } from '@tanstack/react-query'
import { apiGet } from '../../lib/api'
import { clampLimit, endpointPath } from '../../lib/endpoints'
import {
  SearchResponseSchema,
  parseOrThrow,
  type SearchResponse,
} from '../../lib/schemas'

export const DEFAULT_SEARCH_LIMIT = 20
export const SEARCH_LIMIT_CHOICES = [10, 20, 50, 100] as const

/** GET /api/v1/search?q=...&dir=...&limit=&offset= — public word search. */
export function useSearch(
  q: string,
  dir: 'zo-en' | 'en-zo' | 'both' = 'both',
  limit: number = DEFAULT_SEARCH_LIMIT,
  offset: number = 0,
  options: { enabled?: boolean } = {},
) {
  const effective = clampLimit('search.query.get', limit)
  return useQuery({
    queryKey: ['search', q, dir, effective, offset],
    queryFn: async ({ signal }): Promise<SearchResponse> => {
      const base = endpointPath('search.query.get')
      const query = new URLSearchParams({ q, dir, limit: String(effective), offset: String(offset) })
      const url = `${base}?${query.toString()}`
      return parseOrThrow(
        SearchResponseSchema,
        await apiGet<unknown>(url, { signal }),
        'search',
      )
    },
    enabled: (options.enabled ?? true) && q.trim().length > 0,
  })
}
