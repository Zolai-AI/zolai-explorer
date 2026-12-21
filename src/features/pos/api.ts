/**
 * Endpoint bindings for the POS panel.
 *
 * GET /api/v1/admin/pos — public read of POS tags (listed under admin area
 * since writes are admin-only). POST/PATCH /api/v1/admin/pos — admin write.
 */

import { useMutation, useQuery } from '@tanstack/react-query'
import { apiGet, apiPost, apiPut } from '../../lib/api'
import { endpointPath } from '../../lib/endpoints'
import {
  PosEntrySchema,
  PosEntryListSchema,
  parseOrThrow,
  type PosEntry,
  type PosEntryList,
} from '../../lib/schemas'

/** GET /api/v1/admin/pos — list POS tags. */
export function usePosList(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ['pos', 'list'],
    queryFn: async ({ signal }): Promise<PosEntryList> =>
      parseOrThrow(
        PosEntryListSchema,
        await apiGet<unknown>(endpointPath('admin.pos.list'), { signal }),
        'pos list',
      ),
    enabled: options.enabled ?? true,
  })
}

/** POST /api/v1/admin/pos — create a POS tag (admin). */
export function usePosCreate() {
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
        'pos create',
      ),
  })
}

/** PUT /api/v1/admin/pos/{tag} — update a POS tag (admin). */
export function usePosUpdate() {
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
        await apiPut<PosEntry>(endpointPath('admin.pos.update', { tag: body.tag }), body),
        'pos update',
      ),
  })
}
