/**
 * Endpoint bindings for the Sentences panel.
 *
 * POST /api/v1/sentences/check — public sentence/translation-pair check
 * (Gemini + ZVS 2018). Results stored with review_status='pending_review'.
 */

import { useMutation } from '@tanstack/react-query'
import { apiPost } from '../../lib/api'
import { endpointPath } from '../../lib/endpoints'
import {
  SentenceCheckResponseSchema,
  parseOrThrow,
  type SentenceCheckResponse,
} from '../../lib/schemas'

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
