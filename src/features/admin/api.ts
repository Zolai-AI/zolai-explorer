/**
 * Endpoint bindings for the Admin panel — full control over all linguistic data.
 *
 * Every route here is admin role-gated (`scope: 'admin role'` in endpoints.ts).
 * Public can VIEW all data read-only via the public dictionary/search/sentences
 * routes; admin writes everything here.
 *
 * Pagination on every list endpoint (limit/offset). No unbounded lists.
 */

import { z } from 'zod'
import { useMutation, useQuery } from '@tanstack/react-query'
import { apiGet, apiPost, apiPut, apiPatch, apiDelete } from '../../lib/api'
import { clampLimit, endpointPath, queryLimitPath } from '../../lib/endpoints'
import {
  DictionaryListSchema,
  PosEntrySchema,
  PosEntryListSchema,
  SentenceCheckSchema,
  MeaningSelectionSchema,
  MeaningFeedbackSchema,
  TranslationPairSchema,
  TranslationPairListSchema,
  AdminTableRowsSchema,
  parseOrThrow,
  type DictionaryList,
  type PosEntry,
  type SentenceCheck,
  type MeaningSelection,
  type MeaningFeedback,
  type TranslationPair,
  type TranslationPairList,
  type AdminTableRows,
} from '../../lib/schemas'

const ADMIN_LIMIT = 50

/* ───────────────────────── POS (admin write, public read surface) ─────── */

export function useAdminPosList(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ['admin', 'pos'],
    queryFn: async ({ signal }): Promise<PosEntry[]> => {
      const data = await apiGet<unknown>(endpointPath('admin.pos.list'), { signal })
      const parsed = parseOrThrow(PosEntryListSchema, data, 'admin pos list')
      return parsed.items
    },
    enabled: options.enabled ?? true,
  })
}

export function useAdminPosCreate() {
  return useMutation({
    mutationFn: async (body: {
      tag: string
      label: string
      description?: string
      zvs_example?: string
      example_gloss?: string
      active?: number
    }): Promise<PosEntry> =>
      parseOrThrow(
        PosEntrySchema,
        await apiPost<PosEntry>(endpointPath('admin.pos.create'), body),
        'admin pos create',
      ),
  })
}

export function useAdminPosUpdate() {
  return useMutation({
    mutationFn: async (body: {
      tag: string
      label: string
      description?: string
      zvs_example?: string
      example_gloss?: string
      active?: number
    }): Promise<PosEntry> =>
      parseOrThrow(
        PosEntrySchema,
        await apiPut<PosEntry>(
          endpointPath('admin.pos.update', { tag: body.tag }),
          body,
        ),
        'admin pos update',
      ),
  })
}

/* ───────────────────────── Dictionary (admin full CRUD) ───────────────── */

export function useAdminDictionaryList(
  limit: number = ADMIN_LIMIT,
  offset: number = 0,
  options: { enabled?: boolean } = {},
) {
  const effective = clampLimit('admin.dictionary.list', limit)
  return useQuery({
    queryKey: ['admin', 'dictionary', 'list', effective, offset],
    queryFn: async ({ signal }): Promise<DictionaryList> => {
      const base = queryLimitPath('admin.dictionary.list', {}, effective)
      const url = `${base}&offset=${offset}`
      return parseOrThrow(
        DictionaryListSchema,
        await apiGet<unknown>(url, { signal }),
        'admin dictionary list',
      )
    },
    enabled: options.enabled ?? true,
  })
}

export function useAdminDictionaryGet(id: number, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ['admin', 'dictionary', id],
    queryFn: async ({ signal }): Promise<Record<string, unknown>> =>
      apiGet<Record<string, unknown>>(
        endpointPath('admin.dictionary.get', { id: String(id) }),
        { signal },
      ),
    enabled: (options.enabled ?? true) && id > 0,
  })
}

export function useAdminDictionaryUpdate() {
  return useMutation({
    mutationFn: async (body: {
      id: number
      zolai?: string
      english?: string
      english_clean?: string
      myanmar?: string
      pos?: string
      pos_canonical?: string
      ipa?: string
      review_status?: string
      source?: string
      confidence?: number
    }): Promise<{ success: boolean; id: number; updated: string[] }> =>
      apiPatch<{ success: boolean; id: number; updated: string[] }>(
        endpointPath('admin.dictionary.update', { id: String(body.id) }),
        body,
      ),
  })
}

export function useAdminDictionaryDelete() {
  return useMutation({
    mutationFn: async (id: number): Promise<{ success: boolean; id: number }> =>
      apiDelete<{ success: boolean; id: number }>(
        endpointPath('admin.dictionary.delete', { id: String(id) }),
      ),
  })
}

/* ───────────────────────── Sentence checks (admin) ───────────────────── */

export function useAdminSentencesList(
  limit: number = ADMIN_LIMIT,
  offset: number = 0,
  reviewStatus?: string,
  options: { enabled?: boolean } = {},
) {
  const effective = clampLimit('admin.sentences.list', limit)
  return useQuery({
    queryKey: ['admin', 'sentences', 'list', effective, offset, reviewStatus],
    queryFn: async ({ signal }): Promise<{ items: SentenceCheck[]; total: number }> => {
      const base = queryLimitPath('admin.sentences.list', {}, effective)
      const query = new URLSearchParams({ offset: String(offset) })
      if (reviewStatus) query.set('review_status', reviewStatus)
      const url = `${base}&${query.toString()}`
      const data = await apiGet<unknown>(url, { signal })
      const parsed = parseOrThrow(
        z.object({
          items: z.array(SentenceCheckSchema),
          limit: z.number(),
          offset: z.number(),
          total: z.number(),
          has_more: z.boolean(),
        }),
        data,
        'admin sentences list',
      )
      return { items: parsed.items, total: parsed.total }
    },
    enabled: options.enabled ?? true,
  })
}

export function useAdminSentenceVerify() {
  return useMutation({
    mutationFn: async (body: {
      id: number
      review_status: 'verified' | 'rejected'
      reviewer_notes?: string
    }): Promise<{ success: boolean; id: number; review_status: string }> =>
      apiPatch<{ success: boolean; id: number; review_status: string }>(
        endpointPath('admin.sentences.verify', { id: String(body.id) }),
        { review_status: body.review_status, reviewer_notes: body.reviewer_notes },
      ),
  })
}

/* ───────────────────────── Meaning selections (admin) ────────────────── */

export function useAdminMeaningSelections(
  limit: number = ADMIN_LIMIT,
  offset: number = 0,
  entryId?: number,
  options: { enabled?: boolean } = {},
) {
  const effective = clampLimit('admin.meaning.selections', limit)
  return useQuery({
    queryKey: ['admin', 'meaning-selections', effective, offset, entryId],
    queryFn: async ({ signal }): Promise<{ items: MeaningSelection[]; total: number }> => {
      const base = queryLimitPath('admin.meaning.selections', {}, effective)
      const query = new URLSearchParams({ offset: String(offset) })
      if (entryId !== undefined) query.set('entry_id', String(entryId))
      const url = `${base}&${query.toString()}`
      const data = await apiGet<unknown>(url, { signal })
      const parsed = parseOrThrow(
        z.object({
          items: z.array(MeaningSelectionSchema),
          limit: z.number(),
          offset: z.number(),
          total: z.number(),
          has_more: z.boolean(),
        }),
        data,
        'admin meaning selections',
      )
      return { items: parsed.items, total: parsed.total }
    },
    enabled: options.enabled ?? true,
  })
}

/* ───────────────────────── Meaning feedback (admin) ──────────────────── */

export function useAdminMeaningFeedback(
  limit: number = ADMIN_LIMIT,
  offset: number = 0,
  entryId?: number,
  addressed?: number,
  options: { enabled?: boolean } = {},
) {
  const effective = clampLimit('admin.meaning.feedback', limit)
  return useQuery({
    queryKey: ['admin', 'meaning-feedback', effective, offset, entryId, addressed],
    queryFn: async ({ signal }): Promise<{ items: MeaningFeedback[]; total: number }> => {
      const base = queryLimitPath('admin.meaning.feedback', {}, effective)
      const query = new URLSearchParams({ offset: String(offset) })
      if (entryId !== undefined) query.set('entry_id', String(entryId))
      if (addressed !== undefined) query.set('addressed', String(addressed))
      const url = `${base}&${query.toString()}`
      const data = await apiGet<unknown>(url, { signal })
      const parsed = parseOrThrow(
        z.object({
          items: z.array(MeaningFeedbackSchema),
          limit: z.number(),
          offset: z.number(),
          total: z.number(),
          has_more: z.boolean(),
        }),
        data,
        'admin meaning feedback',
      )
      return { items: parsed.items, total: parsed.total }
    },
    enabled: options.enabled ?? true,
  })
}

export function useAdminMeaningFeedbackAddress() {
  return useMutation({
    mutationFn: async (body: {
      id: number
      addressed: boolean
    }): Promise<{ success: boolean; id: number; addressed: number }> =>
      apiPatch<{ success: boolean; id: number; addressed: number }>(
        endpointPath('admin.meaning.feedback.address', { id: String(body.id) }),
        { addressed: body.addressed ? 1 : 0 },
      ),
  })
}

/* ───────────────────────── Translation pairs (admin) ─────────────────── */

export function useAdminPairsList(
  limit: number = ADMIN_LIMIT,
  offset: number = 0,
  direction?: string,
  options: { enabled?: boolean } = {},
) {
  const effective = clampLimit('admin.pairs.list', limit)
  return useQuery({
    queryKey: ['admin', 'pairs', 'list', effective, offset, direction],
    queryFn: async ({ signal }): Promise<TranslationPairList> => {
      const base = queryLimitPath('admin.pairs.list', {}, effective)
      const query = new URLSearchParams({ offset: String(offset) })
      if (direction) query.set('direction', direction)
      const url = `${base}&${query.toString()}`
      return parseOrThrow(
        TranslationPairListSchema,
        await apiGet<unknown>(url, { signal }),
        'admin pairs list',
      )
    },
    enabled: options.enabled ?? true,
  })
}

export function useAdminPairsAdd() {
  return useMutation({
    mutationFn: async (body: {
      source: string
      target: string
      direction?: string
      reference?: string
      confidence?: number
    }): Promise<TranslationPair> =>
      parseOrThrow(
        TranslationPairSchema,
        await apiPost<TranslationPair>(endpointPath('admin.pairs.add'), body),
        'admin pairs add',
      ),
  })
}

/* ───────────────────────── Full DB view (admin) ─────────────────────── */

export function useAdminTablesList(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ['admin', 'tables'],
    queryFn: async ({ signal }): Promise<{ tables: string[]; count: number }> =>
      apiGet<{ tables: string[]; count: number }>(endpointPath('admin.tables.list'), { signal }),
    enabled: options.enabled ?? true,
  })
}

export function useAdminTableRead(
  tableName: string,
  limit: number = ADMIN_LIMIT,
  offset: number = 0,
  options: { enabled?: boolean } = {},
) {
  const effective = clampLimit('admin.table.read', limit)
  return useQuery({
    queryKey: ['admin', 'table', tableName, effective, offset],
    queryFn: async ({ signal }): Promise<AdminTableRows> => {
      const base = queryLimitPath('admin.table.read', { table_name: tableName }, effective)
      const url = `${base}&offset=${offset}`
      return parseOrThrow(
        AdminTableRowsSchema,
        await apiGet<unknown>(url, { signal }),
        'admin table read',
      )
    },
    enabled: (options.enabled ?? true) && tableName.length > 0,
  })
}
