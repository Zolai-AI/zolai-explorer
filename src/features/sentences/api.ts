/**
 * Endpoint bindings for the Sentences panel.
 *
 * POST /api/v1/sentences/check — public sentence/translation-pair check
 * (Gemini + ZVS 2018). Results stored with review_status='pending_review'.
 * GET  /api/v1/sentences/list — paginated list of all sentence checks
 * (ZO↔EN translation pairs).
 */

import { z } from 'zod'
import { useMutation, useQuery } from '@tanstack/react-query'
import { apiGet, apiPost } from '../../lib/api'
import { clampLimit, endpointPath, queryLimitPath } from '../../lib/endpoints'
import {
  SentenceCheckResponseSchema,
  parseOrThrow,
  type SentenceCheckResponse,
} from '../../lib/schemas'

export const DEFAULT_SENTENCE_LIMIT = 20
export const SENTENCE_LIMIT_CHOICES = [10, 20, 50, 100] as const

/** POST /api/v1/sentences/check — public sentence check. */
export function useSentenceCheck() {
  return useMutation({
    mutationFn: async (body: {
      zolai_text: string
      english_text?: string
      direction?: 'zo-en' | 'en-zo' | 'both'
      source?: string
    }): Promise<SentenceCheckResponse> =>
      parseOrThrow(
        SentenceCheckResponseSchema,
        await apiPost<SentenceCheckResponse>(endpointPath('sentences.check'), body),
        'sentence check',
      ),
  })
}

/** GET /api/v1/sentences/list — paginated list of all sentence checks. */
export function useSentenceList(
  limit: number = DEFAULT_SENTENCE_LIMIT,
  offset: number = 0,
  reviewStatus?: string,
  direction?: string,
  options: { enabled?: boolean } = {},
) {
  const effective = clampLimit('sentences.list', limit)
  return useQuery({
    queryKey: ['sentences', 'list', effective, offset, reviewStatus, direction],
    queryFn: async ({ signal }) => {
      const base = queryLimitPath('sentences.list', {}, effective)
      const query = new URLSearchParams({ offset: String(offset) })
      if (reviewStatus) query.set('review_status', reviewStatus)
      if (direction) query.set('direction', direction)
      const url = `${base}&${query.toString()}`
      const data = await apiGet<unknown>(url, { signal })
      return parseOrThrow(
        z.object({
          items: z.array(z.any()),
          limit: z.number(),
          offset: z.number(),
          total: z.number(),
          has_more: z.boolean(),
        }),
        data,
        'sentences list',
      )
    },
    enabled: options.enabled ?? true,
  })
}
