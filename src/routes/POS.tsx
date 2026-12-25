/**
 * POS page — part-of-speech registry (controlled vocabulary of Zolai tags).
 *
 * GET /api/v1/admin/pos — public read of POS tags. POST/PUT /api/v1/admin/pos —
 * admin write. All lists paginated. No mock data.
 */

import { useState } from 'react'
import { SlidersHorizontal, Plus, ShieldCheck } from 'lucide-react'
import { usePosList, usePosCreate } from '../features/pos/api'
import { Card } from '../components/Card'
import { DataTable, type Column } from '../components/DataTable'
import { Empty } from '../components/Empty'
import { ErrorState } from '../components/ErrorState'
import { PageHeader } from '../components/PageHeader'
import { Skeleton } from '../components/Skeleton'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import type { PosEntry } from '../lib/schemas'

export function POS() {
  const [tag, setTag] = useState('')
  const [label, setLabel] = useState('')
  const [description, setDescription] = useState('')
  const [zvsExample, setZvsExample] = useState('')
  const [exampleGloss, setExampleGloss] = useState('')
  const [active, setActive] = useState(1)
  const [createError, setCreateError] = useState<string | null>(null)
  const list = usePosList()
  const create = usePosCreate()

  const entries = list.data?.items ?? []

  const columns: Column<PosEntry>[] = [
    { key: 'tag', header: 'Tag' , cell: (row) => String(row['tag'] ?? '')},
    { key: 'label', header: 'Label' , cell: (row) => String(row['label'] ?? '')},
    { key: 'description', header: 'Description' , cell: (row) => String(row['description'] ?? '')},
    { key: 'zvs_example', header: 'ZVS Example' , cell: (row) => String(row['zvs_example'] ?? '')},
    { key: 'active', header: 'Active' , cell: (row) => String(row['active'] ?? '')},
  ]

  const handleCreate = async () => {
    if (!tag.trim() || !label.trim()) return
    try {
      await create.mutateAsync({
        tag: tag.trim(),
        label: label.trim(),
        description: description || undefined,
        zvs_example: zvsExample || undefined,
        example_gloss: exampleGloss || undefined,
        active,
      })
      setTag('')
      setLabel('')
      setDescription('')
      setZvsExample('')
      setExampleGloss('')
      setActive(1)
      setCreateError(null)
      list.refetch()
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Failed to create POS tag')
    }
  }

  if (list.isError) {
    return <ErrorState error={list.error} onRetry={() => list.refetch()} />
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="POS"
        description="Controlled vocabulary of Zolai POS tags."
        hint="Admins can create and update tags. The list is whatever the API returns — this page does not invent tags."
        icon={<ShieldCheck className="size-5" aria-hidden />}
      />

      <Card>
        <div className="p-4 space-y-4">
          {/* Create form (admin) */}
          <div className="border-t pt-4 space-y-3">
            <div className="flex items-center gap-2">
              <Plus className="size-4" aria-hidden />
              <span className="font-medium">Add POS tag (admin)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="form-field">
                <Label htmlFor="pos-tag">Tag</Label>
                <Input
                  id="pos-tag"
                  value={tag}
                  onChange={(e) => setTag(e.target.value)}
                  placeholder="e.g. n"
                />
              </div>
              <div className="form-field">
                <Label htmlFor="pos-label">Label</Label>
                <Input
                  id="pos-label"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="e.g. Noun"
                />
              </div>
              <div className="form-field">
                <Label htmlFor="pos-zvs">ZVS example</Label>
                <Input
                  id="pos-zvs"
                  value={zvsExample}
                  onChange={(e) => setZvsExample(e.target.value)}
                  placeholder="e.g. pasian"
                />
              </div>
              <div className="form-field">
                <Label htmlFor="pos-active">Active</Label>
                <Input
                  id="pos-active"
                  type="number"
                  value={active}
                  onChange={(e) => setActive(Number(e.target.value) || 1)}
                  min={0}
                  max={1}
                />
              </div>
            </div>
            <div className="form-field">
              <Label htmlFor="pos-description">Description</Label>
              <Input
                id="pos-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Part of speech description"
              />
            </div>
            <div className="form-field">
              <Label htmlFor="pos-gloss">Example gloss</Label>
              <Input
                id="pos-gloss"
                value={exampleGloss}
                onChange={(e) => setExampleGloss(e.target.value)}
                placeholder="English gloss of example"
              />
            </div>
            <Button
              onClick={handleCreate}
              disabled={create.isPending || !tag.trim() || !label.trim()}
            >
              {create.isPending ? 'Creating…' : 'Create tag'}
            </Button>
            {createError && (
              <p className="text-xs text-destructive">{createError}</p>
            )}
          </div>
        </div>
      </Card>

      {list.isPending && entries.length === 0 ? (
        <div className="space-y-4">
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-8 w-full" />
        </div>
      ) : entries.length === 0 ? (
        <Empty
          title="No POS tags"
          hint="No part-of-speech tags are registered yet. Admin can create tags above."
          icon={<SlidersHorizontal className="size-5" aria-hidden />}
        />
      ) : (
        <DataTable
          columns={columns}
          rows={entries as PosEntry[]}
          rowKey={(row) => row.tag}
          pageSize={50}
          serverLimit={50}
          rowsReach="limit"
        />
      )}
    </div>
  )
}
