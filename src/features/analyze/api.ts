/**
 * Endpoint bindings for the Analyze and Search panels.
 *
 * All three are POST endpoints with a JSON body, so they run as mutations —
 * TanStack Query only fetches on demand here, matching the API contract.
 */

import { useMutation } from '@tanstack/react-query'
import { apiGet, apiPost } from '../../lib/api'
import { endpointPath } from '../../lib/endpoints'
import {
  ParagraphAnalysisSchema,
  PosAnalysisSchema,
  SearchSchema,
  SentenceAnalysisSchema,
  SyllableAnalysisSchema,
  parseOrThrow,
  type ParagraphAnalysis,
  type PosAnalysis,
  type SearchResults,
  type SentenceAnalysis,
  type SyllableAnalysis,
} from '../../lib/schemas' 

export function useAnalyzeSentence() {
  return useMutation({
    mutationFn: async (text: string): Promise<SentenceAnalysis> =>
      parseOrThrow(
        SentenceAnalysisSchema,
        await apiPost<unknown>(endpointPath('analyze.sentence'), { text }),
        'sentence analysis',
      ),
  })
}

export function useAnalyzeParagraph() {
  return useMutation({
    mutationFn: async (text: string): Promise<ParagraphAnalysis> =>
      parseOrThrow(
        ParagraphAnalysisSchema,
        await apiPost<unknown>(endpointPath('analyze.paragraph'), { text }),
        'paragraph analysis',
      ),
  })
}

export function usePosTag() {
  return useMutation({
    mutationFn: async (text: string): Promise<PosAnalysis> =>
      parseOrThrow(
        PosAnalysisSchema,
        await apiPost<unknown>(endpointPath('linguistics.pos'), { text }),
        'POS analysis',
      ),
  })
}

export function useSyllabify() {
  return useMutation({
    mutationFn: async (word: string): Promise<SyllableAnalysis> =>
      parseOrThrow(
        SyllableAnalysisSchema,
        await apiGet<unknown>(endpointPath('linguistics.syllable', { word })),
        'syllable analysis',
      ),
  })
}

export type SemanticSearchInput = {
  query: string
  limit: number
  source_filter?: string[]
}

export async function postSemanticSearch(input: SemanticSearchInput): Promise<SearchResults> {
  const body: SemanticSearchInput = { query: input.query, limit: input.limit }
  if (input.source_filter?.length) body.source_filter = input.source_filter
  return parseOrThrow(
    SearchSchema,
    await apiPost<unknown>(endpointPath('search.query'), body),
    'semantic search results',
  )
}

export function useSearch() {
  return useMutation({
    mutationFn: postSemanticSearch,
  })
}
