/**
 * Admin page — full control over all linguistic data.
 *
 * Every route here is admin role-gated (`scope: 'admin role'` in endpoints.ts).
 * Public can VIEW all data read-only via the public dictionary/search/sentences
 * routes; admin writes everything here.
 *
 * Pagination on every list endpoint (limit/offset). No unbounded lists. No mock data.
 */

import { useState, type ReactNode } from 'react'
import {
  ShieldCheck,
  Database,
  FileText,
  SlidersHorizontal,
  List,
  Plus,
  Edit,
  BookOpen,
} from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs'
import { Card, CardHeader, CardTitle, CardContent } from '../components/Card'
import { DataTable, type Column } from '../components/DataTable'
import { Empty } from '../components/Empty'
import { ErrorState } from '../components/ErrorState'
import { PageHeader } from '../components/PageHeader'
import { Skeleton } from '../components/Skeleton'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Textarea } from '../components/ui/textarea'
import { Label } from '../components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select'
import { Badge } from '../components/ui/badge'
import {
  useAdminPosList,
  useAdminPosCreate,
  useAdminDictionaryList,
  useAdminDictionaryUpdate,
  useAdminDictionaryDelete,
  useAdminSentencesList,
  useAdminSentenceVerify,
  useAdminMeaningSelections,
  useAdminMeaningFeedback,
  useAdminMeaningFeedbackAddress,
  useAdminPairsList,
  useAdminPairsAdd,
  useAdminTablesList,
  useAdminTableRead,
} from '../features/admin/api'
import type {
  PosEntry,
  DictionaryEntry,
  SentenceCheck,
  TranslationPair,
} from '../lib/schemas'
import { formatCount } from '../lib/format'

const ADMIN_LIMIT = 50

/** The six admin sections. `isAdminTab` narrows the Radix tab string to this
 *  union, so no `as any` cast is needed on the value change. */
const ADMIN_TABS = ['pos', 'dictionary', 'sentences', 'meaning', 'pairs', 'db'] as const
type AdminTab = (typeof ADMIN_TABS)[number]

function isAdminTab(value: string): value is AdminTab {
  return (ADMIN_TABS as readonly string[]).includes(value)
}

/** The four review statuses the dictionary form may set — the same closed set
 *  the `Select` offers, so the change handler narrows instead of casting. */
const REVIEW_STATUSES = ['pending_review', 'verified', 'rejected', 'deleted'] as const
type ReviewStatus = (typeof REVIEW_STATUSES)[number]

function isReviewStatus(value: string): value is ReviewStatus {
  return (REVIEW_STATUSES as readonly string[]).includes(value)
}

/** The two decisions the sentence-check form may record. */
const VERIFY_DECISIONS = ['verified', 'rejected'] as const
type VerifyDecision = (typeof VERIFY_DECISIONS)[number]

function isVerifyDecision(value: string): value is VerifyDecision {
  return (VERIFY_DECISIONS as readonly string[]).includes(value)
}

/** One row of an arbitrary admin table: the server returns whatever columns
 *  the table has, so rows are string-keyed records — never `any`. */
type DbRow = Record<string, unknown>

/** One header shape for every form section, so the page reads as one surface
 *  instead of four differently-marked spans. */
function SectionHeader({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-muted-foreground [&>svg]:size-4" aria-hidden>
        {icon}
      </span>
      <span className="font-medium">{children}</span>
    </div>
  )
}

export function Admin() {
  const [activeTab, setActiveTab] = useState<AdminTab>('dictionary')

  return (
    <div className="space-y-4">
      <PageHeader
        title="Admin"
        description="Dictionary, sentences, POS, pairs, feedback, and DB view."
        hint="All writes on this page are admin-only. The role comes from the server, never from this screen."
        icon={<ShieldCheck className="size-5" aria-hidden />}
      />

      <Tabs
        value={activeTab}
        onValueChange={(value) => {
          if (isAdminTab(value)) setActiveTab(value)
        }}
        className="w-full"
      >
        {/* Responsive grid: two columns at 375px, three at sm, one row of six
            from lg — the trigger labels never compress into ellipses. */}
        <TabsList className="grid h-auto w-full grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
          <TabsTrigger value="pos" className="h-10 px-4">
            <SlidersHorizontal className="mr-2 size-4" aria-hidden /> POS
          </TabsTrigger>
          <TabsTrigger value="dictionary" className="h-10 px-4">
            <List className="mr-2 size-4" aria-hidden /> Dictionary
          </TabsTrigger>
          <TabsTrigger value="sentences" className="h-10 px-4">
            <FileText className="mr-2 size-4" aria-hidden /> Sentences
          </TabsTrigger>
          <TabsTrigger value="meaning" className="h-10 px-4">
            <Plus className="mr-2 size-4" aria-hidden /> Meaning
          </TabsTrigger>
          <TabsTrigger value="pairs" className="h-10 px-4">
            <BookOpen className="mr-2 size-4" aria-hidden /> Pairs
          </TabsTrigger>
          <TabsTrigger value="db" className="h-10 px-4">
            <Database className="mr-2 size-4" aria-hidden /> DB View
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pos" className="space-y-4 mt-4">
          <AdminPos />
        </TabsContent>
        <TabsContent value="dictionary" className="space-y-4 mt-4">
          <AdminDictionary />
        </TabsContent>
        <TabsContent value="sentences" className="space-y-4 mt-4">
          <AdminSentences />
        </TabsContent>
        <TabsContent value="meaning" className="space-y-4 mt-4">
          <AdminMeaning />
        </TabsContent>
        <TabsContent value="pairs" className="space-y-4 mt-4">
          <AdminPairs />
        </TabsContent>
        <TabsContent value="db" className="space-y-4 mt-4">
          <AdminDB />
        </TabsContent>
      </Tabs>
    </div>
  )
}

/* ───────────────────────── POS section ───────────────────────── */

function AdminPos() {
  const [tag, setTag] = useState('')
  const [label, setLabel] = useState('')
  const [description, setDescription] = useState('')
  const [zvsExample, setZvsExample] = useState('')
  const [exampleGloss, setExampleGloss] = useState('')
  const [active, setActive] = useState(1)
  const [createError, setCreateError] = useState<string | null>(null)
  const list = useAdminPosList()
  const create = useAdminPosCreate()

  const entries = list.data ?? []

  const columns: Column<PosEntry>[] = [
    { key: 'tag', header: 'Tag' , cell: (row) => String(row['tag'] ?? '')},
    { key: 'label', header: 'Label' , cell: (row) => String(row['label'] ?? '')},
    { key: 'description', header: 'Description' , cell: (row) => String(row['description'] ?? '')},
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

  if (list.isError) return <ErrorState error={list.error} onRetry={() => list.refetch()} />

  return (
    <div className="space-y-4">
      <div className="border-t pt-4 space-y-3">
        <SectionHeader icon={<Plus aria-hidden />}>Create POS tag</SectionHeader>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="form-field">
            <Label htmlFor="admin-pos-tag">Tag</Label>
            <Input id="admin-pos-tag" value={tag} onChange={(e) => setTag(e.target.value)} placeholder="e.g. n" />
          </div>
          <div className="form-field">
            <Label htmlFor="admin-pos-label">Label</Label>
            <Input id="admin-pos-label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Noun" />
          </div>
          <div className="form-field">
            <Label htmlFor="admin-pos-zvs">ZVS example</Label>
            <Input id="admin-pos-zvs" value={zvsExample} onChange={(e) => setZvsExample(e.target.value)} placeholder="e.g. pasian" />
          </div>
          <div className="form-field">
            <Label htmlFor="admin-pos-active">Active</Label>
            <Input id="admin-pos-active" type="number" value={active} onChange={(e) => setActive(Number(e.target.value) || 1)} min={0} max={1} />
          </div>
        </div>
        <div className="form-field">
          <Label htmlFor="admin-pos-description">Description</Label>
          <Input id="admin-pos-description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" />
        </div>
        <div className="form-field">
          <Label htmlFor="admin-pos-gloss">Example gloss</Label>
          <Input id="admin-pos-gloss" value={exampleGloss} onChange={(e) => setExampleGloss(e.target.value)} placeholder="English gloss" />
        </div>
        <Button onClick={handleCreate} disabled={create.isPending || !tag.trim() || !label.trim()}>
          {create.isPending ? 'Creating…' : 'Create tag'}
        </Button>
        {createError && <p className="text-xs text-destructive">{createError}</p>}
      </div>

      {list.isPending && entries.length === 0 ? (
        <div className="space-y-4"><Skeleton className="h-8 w-3/4" /><Skeleton className="h-8 w-full" /></div>
      ) : entries.length === 0 ? (
        <Empty title="No POS tags" hint="No POS tags registered yet." icon={<SlidersHorizontal className="size-5" aria-hidden />} />
      ) : (
        <DataTable columns={columns} rows={entries} rowKey={(row) => row.tag} pageSize={ADMIN_LIMIT} serverLimit={ADMIN_LIMIT} rowsReach="limit" />
      )}
    </div>
  )
}

/* ───────────────────────── Dictionary section ───────────────────────── */

function AdminDictionary() {
  const [offset, setOffset] = useState(0)
  const [entryId, setEntryId] = useState<number | null>(null)
  const [english, setEnglish] = useState('')
  const [reviewStatus, setReviewStatus] = useState<ReviewStatus>('pending_review')
  const [editError, setEditError] = useState<string | null>(null)

  const list = useAdminDictionaryList(50, offset)
  const del = useAdminDictionaryDelete()
  const upd = useAdminDictionaryUpdate()

  const entries = list.data?.items ?? []
  const hasMore = list.data?.has_more ?? false

  const columns: Column<DictionaryEntry>[] = [
    { key: 'zolai', header: 'Zolai' , cell: (row) => String(row['zolai'] ?? '')},
    { key: 'english', header: 'English' , cell: (row) => String(row['english'] ?? '')},
    { key: 'pos', header: 'POS' , cell: (row) => String(row['pos'] ?? '')},
    { key: 'review_status', header: 'Review' , cell: (row) => String(row['review_status'] ?? '')},
  ]

  const handleUpdate = async () => {
    if (!entryId) return
    try {
      await upd.mutateAsync({ id: entryId, english: english || undefined, review_status: reviewStatus })
      setEntryId(null)
      setEnglish('')
      setEditError(null)
      list.refetch()
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to update')
    }
  }

  const handleDelete = (id: number) => {
    if (!window.confirm('Soft-delete this entry?')) return
    del.mutateAsync(id).then(() => list.refetch()).catch((err) => {
      setEditError(err instanceof Error ? err.message : 'Failed to delete')
    })
  }

  if (list.isError) return <ErrorState error={list.error} onRetry={() => list.refetch()} />

  return (
    <div className="space-y-4">
      {list.isPending && entries.length === 0 ? (
        <div className="space-y-4">
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-8 w-full" />
        </div>
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={entries as DictionaryEntry[]}
            rowKey={(row) => String(row.id ?? row.zolai)}
            pageSize={50}
            serverLimit={50}
            rowsReach="limit"
          />
          {hasMore && entries.length > 0 && (
            <div className="flex justify-center">
              <Button variant="outline" onClick={() => setOffset((o) => o + 50)}>
                Load more
              </Button>
            </div>
          )}
        </>
      )}

      <div className="border-t pt-4 space-y-3">
        <SectionHeader icon={<Edit aria-hidden />}>Edit entry (admin)</SectionHeader>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="form-field">
            <Label htmlFor="admin-dict-id">Entry id</Label>
            <Input
              id="admin-dict-id"
              type="number"
              value={entryId ?? ''}
              onChange={(e) => setEntryId(Number(e.target.value) || null)}
            />
          </div>
          <div className="form-field">
            <Label htmlFor="admin-dict-english">English</Label>
            <Input id="admin-dict-english" value={english} onChange={(e) => setEnglish(e.target.value)} />
          </div>
          <div className="form-field">
            <Label htmlFor="admin-dict-review">Review status</Label>
            <Select
              value={reviewStatus}
              onValueChange={(v) => {
                if (isReviewStatus(v)) setReviewStatus(v)
              }}
            >
              <SelectTrigger id="admin-dict-review" className="w-full">
                <SelectValue placeholder={reviewStatus} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pending_review">Pending review</SelectItem>
                <SelectItem value="verified">Verified</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
                <SelectItem value="deleted">Deleted</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <div className="form-field">
            <Label htmlFor="admin-dict-delete-id">Entry id to delete</Label>
            <Input
              id="admin-dict-delete-id"
              type="number"
              value={entryId ?? ''}
              onChange={(e) => setEntryId(Number(e.target.value) || null)}
              placeholder="id to delete"
            />
          </div>
          <Button
            onClick={() => entryId && handleDelete(entryId)}
            disabled={!entryId}
            variant="destructive"
            className="w-full sm:w-auto"
          >
            Delete entry
          </Button>
        </div>
        <Button onClick={handleUpdate} disabled={upd.isPending || !entryId}>
          {upd.isPending ? 'Updating…' : 'Update entry'}
        </Button>
        {editError && <p className="text-xs text-destructive">{editError}</p>}
      </div>
    </div>
  )
}

/* ───────────────────────── Sentences section ───────────────────────── */

function AdminSentences() {
  const [offset] = useState(0)
  const [reviewFilter, setReviewFilter] = useState<string | undefined>('pending_review')
  const [checkId, setCheckId] = useState<number | null>(null)
  const [verifyStatus, setVerifyStatus] = useState<VerifyDecision>('verified')
  const [notes, setNotes] = useState('')
  const [verifyError, setVerifyError] = useState<string | null>(null)

  const list = useAdminSentencesList(50, offset, reviewFilter)
  const verify = useAdminSentenceVerify()

  const entries = list.data?.items ?? []

  const columns: Column<SentenceCheck>[] = [
    { key: 'zolai_text', header: 'Zolai' , cell: (row) => String(row['zolai_text'] ?? '')},
    { key: 'english_text', header: 'English' , cell: (row) => String(row['english_text'] ?? '')},
    { key: 'zvs_compliant', header: 'ZVS' , cell: (row) => String(row['zvs_compliant'] ?? '')},
    { key: 'review_status', header: 'Review' , cell: (row) => String(row['review_status'] ?? '')},
  ]

  const handleVerify = async () => {
    if (!checkId) return
    try {
      await verify.mutateAsync({
        id: checkId,
        review_status: verifyStatus,
        reviewer_notes: notes || undefined,
      })
      setCheckId(null)
      setNotes('')
      setVerifyError(null)
      list.refetch()
    } catch (err) {
      setVerifyError(err instanceof Error ? err.message : 'Failed to verify')
    }
  }

  if (list.isError) return <ErrorState error={list.error} onRetry={() => list.refetch()} />

  return (
    <div className="space-y-4">
      <div className="form-toolbar">
        <div className="form-field sm:w-56">
          <Label htmlFor="admin-sentence-filter">Review status filter</Label>
          <Select value={reviewFilter ?? ''} onValueChange={(v) => setReviewFilter(v || undefined)}>
            <SelectTrigger id="admin-sentence-filter" className="w-full">
              <SelectValue placeholder={reviewFilter ?? 'all'} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All</SelectItem>
              <SelectItem value="pending_review">Pending</SelectItem>
              <SelectItem value="verified">Verified</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {list.isPending && entries.length === 0 ? (
        <div className="space-y-4">
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-8 w-full" />
        </div>
      ) : (
        <DataTable
          columns={columns}
          rows={entries as SentenceCheck[]}
          rowKey={(row) => String(row.id)}
          pageSize={50}
          serverLimit={50}
          rowsReach="limit"
        />
      )}

      <div className="border-t pt-4 space-y-3">
        <SectionHeader icon={<FileText aria-hidden />}>Verify / reject sentence check</SectionHeader>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="form-field">
            <Label htmlFor="admin-check-id">Check id</Label>
            <Input
              id="admin-check-id"
              type="number"
              value={checkId ?? ''}
              onChange={(e) => setCheckId(Number(e.target.value) || null)}
            />
          </div>
          <div className="form-field">
            <Label htmlFor="admin-check-decision">Decision</Label>
            <Select
              value={verifyStatus}
              onValueChange={(v) => {
                if (isVerifyDecision(v)) setVerifyStatus(v)
              }}
            >
              <SelectTrigger id="admin-check-decision" className="w-full">
                <SelectValue placeholder={verifyStatus} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="verified">Verified</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="form-field">
          <Label htmlFor="admin-check-notes">Reviewer notes</Label>
          <Input id="admin-check-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes" />
        </div>
        <Button onClick={handleVerify} disabled={verify.isPending || !checkId}>
          {verify.isPending ? 'Deciding…' : 'Decide'}
        </Button>
        {verifyError && <p className="text-xs text-destructive">{verifyError}</p>}
      </div>
    </div>
  )
}

/* ───────────────────────── Meaning section ───────────────────────── */

function AdminMeaning() {
  const [offset] = useState(0)

  const selections = useAdminMeaningSelections(50, offset)
  const feedback = useAdminMeaningFeedback(50, offset)
  const address = useAdminMeaningFeedbackAddress()

  const selEntries = selections.data?.items ?? []
  const fbEntries = feedback.data?.items ?? []

  const handleAddress = async (id: number, addressed: boolean) => {
    try {
      await address.mutateAsync({ id, addressed })
      feedback.refetch()
    } catch (err) {
      // errors surface via toast/error boundary
    }
  }

  if (selections.isError || feedback.isError) {
    return (
      <ErrorState
        error={selections.error ?? feedback.error}
        onRetry={() => {
          selections.refetch()
          feedback.refetch()
        }}
      />
    )
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Meaning selections (correct-answer votes)</CardTitle>
          </CardHeader>
          <CardContent>
            {selections.isPending && selEntries.length === 0 ? (
              <div className="space-y-4">
                <Skeleton className="h-8 w-3/4" />
                <Skeleton className="h-8 w-full" />
              </div>
            ) : selEntries.length === 0 ? (
              <Empty
                title="No meaning selections"
                hint="No correct-answer votes recorded yet."
                icon={<List className="size-5" aria-hidden />}
              />
            ) : (
              <div className="space-y-2">
                {selEntries.map((s) => (
                  <div key={s.id} className="flex items-center justify-between p-2 border rounded">
                    <div>
                      <div className="font-mono text-sm">{s.meaning}</div>
                      <div className="text-xs text-muted-foreground">
                        Entry #{s.entry_id} · selected by {s.selected_by ?? 'anonymous'}
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground">{s.selected_at}</div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Meaning feedback</CardTitle>
          </CardHeader>
          <CardContent>
            {feedback.isPending && fbEntries.length === 0 ? (
              <div className="space-y-4">
                <Skeleton className="h-8 w-3/4" />
                <Skeleton className="h-8 w-full" />
              </div>
            ) : fbEntries.length === 0 ? (
              <Empty
                title="No meaning feedback"
                hint="No free-text feedback submitted yet."
                icon={<FileText className="size-5" aria-hidden />}
              />
            ) : (
              <div className="space-y-2">
                {fbEntries.map((f) => (
                  <div key={f.id} className="p-2 border rounded">
                    <div className="font-mono text-sm">{f.meaning}</div>
                    <div className="text-sm">{f.feedback}</div>
                    <div className="flex items-center justify-between text-xs mt-1">
                      <span>Submitted by {f.submitted_by ?? 'anonymous'}</span>
                      <Badge variant={f.addressed ? 'default' : 'secondary'}>
                        {f.addressed ? 'addressed' : 'open'}
                      </Badge>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => handleAddress(f.id, !f.addressed)}
                      disabled={address.isPending}
                    >
                      {address.isPending ? '…' : f.addressed ? 'Unaddress' : 'Address'}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

/* ───────────────────────── Pairs section ───────────────────────── */

function AdminPairs() {
  const [offset] = useState(0)
  const [direction, setDirection] = useState<string | undefined>('zo-en')
  const [source, setSource] = useState('')
  const [target, setTarget] = useState('')
  const [ref, setRef] = useState('')
  const [conf, setConf] = useState('0.0')
  const [addError, setAddError] = useState<string | null>(null)

  const list = useAdminPairsList(50, offset, direction)
  const add = useAdminPairsAdd()

  const entries = list.data?.items ?? []

  const columns: Column<TranslationPair>[] = [
    { key: 'source', header: 'Source' , cell: (row) => String(row['source'] ?? '')},
    { key: 'target', header: 'Target' , cell: (row) => String(row['target'] ?? '')},
    { key: 'direction', header: 'Direction' , cell: (row) => String(row['direction'] ?? '')},
    { key: 'confidence', header: 'Confidence' , cell: (row) => String(row['confidence'] ?? '')},
  ]

  const handleAdd = async () => {
    if (!source.trim() || !target.trim()) return
    try {
      await add.mutateAsync({
        source: source.trim(),
        target: target.trim(),
        direction: direction || 'zo-en',
        reference: ref || undefined,
        confidence: parseFloat(conf) || 0,
      })
      setSource('')
      setTarget('')
      setRef('')
      setConf('0.0')
      setAddError(null)
      list.refetch()
    } catch (err) {
      setAddError(err instanceof Error ? err.message : 'Failed to add pair')
    }
  }

  if (list.isError) return <ErrorState error={list.error} onRetry={() => list.refetch()} />

  return (
    <div className="space-y-4">
      <div className="form-toolbar">
        <div className="form-field sm:w-56">
          <Label htmlFor="admin-pairs-direction">Direction filter</Label>
          <Select value={direction ?? ''} onValueChange={(v) => setDirection(v || undefined)}>
            <SelectTrigger id="admin-pairs-direction" className="w-full">
              <SelectValue placeholder={direction ?? 'all'} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All</SelectItem>
              <SelectItem value="zo-en">ZO → EN</SelectItem>
              <SelectItem value="en-zo">EN → ZO</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {list.isPending && entries.length === 0 ? (
        <div className="space-y-4">
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-8 w-full" />
        </div>
      ) : (
        <DataTable
          columns={columns}
          rows={entries as TranslationPair[]}
          rowKey={(row) => String(row.id ?? row.source)}
          pageSize={50}
          serverLimit={50}
          rowsReach="limit"
        />
      )}

      <div className="border-t pt-4 space-y-3">
        <SectionHeader icon={<BookOpen aria-hidden />}>Add translation pair</SectionHeader>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="form-field">
            <Label htmlFor="admin-pair-source">Source</Label>
            <Textarea
              id="admin-pair-source"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="Zolai sentence"
              rows={3}
              className="min-h-24 resize-y field-sizing-fixed"
            />
          </div>
          <div className="form-field">
            <Label htmlFor="admin-pair-target">Target</Label>
            <Textarea
              id="admin-pair-target"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder="English translation"
              rows={3}
              className="min-h-24 resize-y field-sizing-fixed"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="form-field">
            <Label htmlFor="admin-pair-conf">Confidence</Label>
            <Input id="admin-pair-conf" value={conf} onChange={(e) => setConf(e.target.value)} placeholder="0.0" />
          </div>
          <div className="form-field">
            <Label htmlFor="admin-pair-ref">Reference</Label>
            <Input id="admin-pair-ref" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="e.g. GEN 1:1" />
          </div>
        </div>
        <Button onClick={handleAdd} disabled={add.isPending || !source.trim() || !target.trim()}>
          {add.isPending ? 'Adding…' : 'Add pair'}
        </Button>
        {addError && <p className="text-xs text-destructive">{addError}</p>}
      </div>
    </div>
  )
}

/* ───────────────────────── Full DB view section ───────────────────────── */

function AdminDB() {
  const [selectedTable, setSelectedTable] = useState<string | null>(null)
  const [limit, setLimit] = useState(50)
  const [offset, setOffset] = useState(0)

  const tablesList = useAdminTablesList()
  const tableRead = useAdminTableRead(selectedTable || '', limit, offset, {
    enabled: !!selectedTable,
  })

  const tblRows = tableRead.data

  if (tablesList.isError) return <ErrorState error={tablesList.error} onRetry={() => tablesList.refetch()} />

  return (
    <div className="space-y-4">
      <div className="form-toolbar">
        <div className="form-field sm:min-w-64">
          <Label htmlFor="admin-db-table">Table</Label>
          <Select
            value={selectedTable ?? ''}
            onValueChange={(v) => {
              setSelectedTable(v || null)
              setOffset(0)
            }}
          >
            <SelectTrigger id="admin-db-table" className="w-full">
              <SelectValue placeholder={selectedTable ?? 'choose a table'} />
            </SelectTrigger>
            <SelectContent>
              {(tablesList.data?.tables ?? []).map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {selectedTable && (
        <>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <span className="font-medium">
              Rows in <code className="font-mono">{selectedTable}</code>
            </span>
            <Select value={String(limit)} onValueChange={(v) => {
              setLimit(Number(v))
              setOffset(0)
            }}>
              <SelectTrigger className="w-full sm:w-24" aria-label="Rows per page">
                <SelectValue placeholder={String(limit)} />
              </SelectTrigger>
              <SelectContent>
                {[10, 20, 50, 100, 200, 500].map((c) => (
                  <SelectItem key={String(c)} value={String(c)}>
                    {String(c)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {tableRead.isPending && !tblRows ? (
            <div className="space-y-4">
              <Skeleton className="h-8 w-3/4" />
              <Skeleton className="h-8 w-full" />
            </div>
          ) : tblRows ? (
            <>
              <div className="text-xs text-muted-foreground mb-2">
                {formatCount(tblRows.total)} total rows · showing{' '}
                {formatCount(tblRows.items.length)} (offset {formatCount(tblRows.offset)})
              </div>
              {tblRows.items.length > 0 ? (
                <DataTable
                  columns={Object.keys(tblRows.items[0] ?? {}).map(
                    (k): Column<DbRow> => ({
                      key: k,
                      header: k,
                      cell: (row) => String(row[k] ?? ''),
                    }),
                  )}
                  rows={tblRows.items}
                  rowKey={(row) => {
                    // The id column is a convention, not a guarantee — an
                    // arbitrary table may not have one, so fall back to the
                    // first key the server actually returned (and to an empty
                    // key only when the row is genuinely empty).
                    const firstKey = Object.keys(row)[0]
                    return String(row.id ?? (firstKey === undefined ? '' : row[firstKey]))
                  }}
                  pageSize={limit}
                  serverLimit={limit}
                  rowsReach="limit"
                />
              ) : (
                <Empty title="No rows" hint={`Table ${selectedTable} has no rows.`} icon={<Database className="size-5" aria-hidden />} />
              )}
              {tblRows.has_more && (
                <div className="flex justify-center">
                  <Button variant="outline" size="sm" onClick={() => setOffset((o) => o + limit)}>
                    Load more
                  </Button>
                </div>
              )}
            </>
          ) : (
            <Empty
              title="No rows"
              hint={`Table ${selectedTable} has no rows.`}
              icon={<Database className="size-5" aria-hidden />}
            />
          )}
        </>
      )}

      {!selectedTable && (
        <Empty
          title="Select a table"
          hint="Choose a table from the dropdown to browse its rows."
          icon={<Database className="size-5" aria-hidden />}
        />
      )}
    </div>
  )
}
