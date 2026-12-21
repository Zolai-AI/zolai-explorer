/**
 * Endpoint bindings for Gemini content generation.
 *
 * POST /api/v1/gemini/generate — admin-only: generate Zolai content via Gemini,
 * output ZVS-checked. Needs GEMINI_API_KEY on the server.
 */

import { useMutation } from '@tanstack/react-query'
import { apiPost } from '../../lib/api'
import { endpointPath } from '../../lib/endpoints'
import {
  GeminiGenerateSchema,
  parseOrThrow,
  type GeminiGenerate,
} from '../../lib/schemas'

/** POST /api/v1/gemini/generate — admin: generate Zolai content via Gemini. */
export function useGeminiGenerate() {
  return useMutation({
    mutationFn: async (body: {
      prompt: string
      language?: string
      max_tokens?: number
    }): Promise<GeminiGenerate> =>
      parseOrThrow(
        GeminiGenerateSchema,
        await apiPost<GeminiGenerate>(endpointPath('gemini.generate'), body),
        'gemini generate',
      ),
  })
}
