/**
 * Endpoint bindings for the POS panel.
 *
 * GET /api/v1/pos is public. POST/PATCH /api/v1/admin/pos are admin writes.
 */

import { useMutation, useQuery } from '@tanstack/react-query'
import { apiGet, apiPatch, apiPost } from '../../lib/api'
import { endpointPath } from '../../lib/endpoints'
import {
  PosEntrySchema,
  PosEntryListSchema,
  parseOrThrow,
  type PosEntry,
  type PosEntryList,
} from '../../lib/schemas'

export async function fetchPosList(signal?: AbortSignal): Promise<PosEntryList> {
  return parseOrThrow(
    PosEntryListSchema,
    await apiGet<unknown>(endpointPath('admin.pos.list'), { signal }),
    'pos list',
  )
}

export type PosWrite = {
  tag: string
  label: string
  description?: string
  zvs_example?: string
  example_gloss?: string
  active?: number
}

export async function createPos(body: PosWrite): Promise<PosEntry> {
  return parseOrThrow(
    PosEntrySchema,
    await apiPost<PosEntry>(endpointPath('admin.pos.create'), body),
    'pos create',
  )
}

export async function updatePos(body: PosWrite): Promise<PosEntry> {
  return parseOrThrow(
    PosEntrySchema,
    await apiPatch<PosEntry>(endpointPath('admin.pos.update', { tag: body.tag }), body),
    'pos update',
  )
}

/** GET /api/v1/pos — list POS tags. */
export function usePosList(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ['pos', 'list'],
    queryFn: ({ signal }) => fetchPosList(signal),
    enabled: options.enabled ?? true,
  })
}

/** POST /api/v1/admin/pos — create a POS tag (admin). */
export function usePosCreate() {
  return useMutation({
    mutationFn: createPos,
  })
}

/** PATCH /api/v1/admin/pos/{tag} — update a POS tag (admin). */
export function usePosUpdate() {
  return useMutation({
    mutationFn: updatePos,
  })
}
