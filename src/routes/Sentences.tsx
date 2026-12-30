/**
 * Sentences page — check Zolai sentences and view all translation pairs.
 *
 * POST /api/v1/sentences/check — public sentence/translation-pair check
 * (Gemini + ZVS 2018). Results stored with review_status='pending_review'.
 * GET  /api/v1/sentences/list — paginated list of all sentence checks
 * (ZO↔EN translation pairs).
 * No mock data.
 */

import { useState } from 'react'
import { FileText, Sparkles, AlertTriangle, List, RefreshCw } from 'lucide-react'
import { useSentenceCheck, useSentenceList } from '../features/sentences/api'
import { Card } from '../components/Card'
import { DataTable, type Column } from '../components/DataTable'
import { Empty } from '../components/Empty'
import { ErrorState } from '../components/ErrorState'
import { PageHeader } from '../components/PageHeader'
import { Button } from '../components/ui/button'
import { Label } from '../components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select'
import { Textarea } from '../components/ui/textarea'
import { Badge } from '../components/ui/badge'
import { Alert, AlertDescription, AlertTitle } from '../components/ui/alert'
import { formatCount } from '../lib/format'
import { ENDPOINTS_BY_ID, publicPath } from '../lib/endpoints'
import type { SentenceCheck } from '../lib/schemas'

const SENTENCE_LIST_PATH = publicPath(ENDPOINTS_BY_ID['sentences.list'])
const REVIEW_FILTERS = ['all', 'pending_review', 'verified', 'rejected'] as const
const DIRECTION_FILTERS = ['all', 'zo-en', 'en-zo'] as const
type ReviewFilter = (typeof REVIEW_FILTERS)[number]
type DirectionFilter = (typeof DIRECTION_FILTERS)[number]

export function Sentences() {
  const [zolaiText, setZolaiText] = useState('')
  const [englishText, setEnglishText] = useState('')
  const [direction, setDirection] = useState<'zo-en' | 'en-zo' | 'both'>('zo-en')

  const [listLimit] = useState(20)
  const [listOffset, setListOffset] = useState(0)
  const [listFilter, setListFilter] = useState<ReviewFilter>('all')
  const [listDirection, setListDirection] = useState<DirectionFilter>('all')

  const check = useSentenceCheck()
  const list = useSentenceList(
    listLimit,
    listOffset,
    listFilter === 'all' ? undefined : listFilter,
    listDirection === 'all' ? undefined : listDirection,
    { enabled: true },
  )

  const [result, setResult] = useState<{
    id: number
    zolai_text: string
    english_text: string | null
    direction: string
    zvs_compliant: boolean
    sov_valid: boolean
    gemini_verdict: string | null
    gemini_confidence: number | null
    review_status: string
    created_at: string
  } | null>(null)

  const handleCheck = async () => {
    if (!zolaiText.trim()) return
    try {
      const res = await check.mutateAsync({
        zolai_text: zolaiText,
        english_text: englishText || undefined,
        direction,
      })
      setResult({
        id: res.id,
        zolai_text: res.zolai_text,
        english_text: res.english_text ?? null,
        direction: res.direction,
        zvs_compliant: res.zvs_compliant,
        sov_valid: res.sov_valid,
        gemini_verdict: res.gemini_verdict ?? null,
        gemini_confidence: res.gemini_confidence ?? null,
        review_status: res.review_status,
        created_at: res.created_at,
      })
      list.refetch()
    } catch { /* mutation state renders the classified error below */ }
  }

  const items = list.data?.items ?? []
  const total = list.data?.total ?? 0
  const hasMore = list.data?.has_more ?? false

  const columns: Column<SentenceCheck>[] = [
    { key: 'zolai_text', header: 'Zolai', cell: (row) => row.zolai_text },
    { key: 'english_text', header: 'English', cell: (row) => row.english_text ?? '—' },
    { key: 'direction', header: 'Direction', cell: (row) => row.direction },
    {
      key: 'zvs_compliant',
      header: 'ZVS',
      cell: (row) =>
        row.zvs_compliant ? (
          <Badge variant="default">Compliant</Badge>
        ) : (
          <Badge variant="destructive">Violation</Badge>
        ),
    },
    { key: 'review_status', header: 'Review', cell: (row) => row.review_status },
  ]

  return (
    <div className="space-y-4">
      <PageHeader
        title="Sentences"
        description="Check Zolai sentences against ZVS 2018. Pairs are listed below."
        hint="Checks orthography, SOV word order, and Gemini judgement. Results are stored with review_status pending_review — never auto-verified."
        icon={<FileText className="size-5" aria-hidden />}
      />

      <Card>
        <div className="p-4 space-y-4">
          <form
            className="grid grid-cols-1 gap-4 sm:grid-cols-2"
            onSubmit={(event) => {
              event.preventDefault()
              void handleCheck()
            }}
          >
            <div className="flex min-w-0 flex-col gap-2">
              <Label htmlFor="sentence-zolai">Zolai sentence</Label>
              <Textarea
                id="sentence-zolai"
                value={zolaiText}
                onChange={(e) => setZolaiText(e.target.value)}
                placeholder="Enter a Zolai sentence"
                rows={3}
                className="min-h-24 resize-y field-sizing-fixed"
              />
            </div>
            <div className="flex min-w-0 flex-col gap-2">
              <Label htmlFor="sentence-english">English translation (optional)</Label>
              <Textarea
                id="sentence-english"
                value={englishText}
                onChange={(e) => setEnglishText(e.target.value)}
                placeholder="Enter its English translation"
                rows={3}
                className="min-h-24 resize-y field-sizing-fixed"
              />
            </div>
            <div className="flex min-w-0 flex-col gap-2">
              <Label htmlFor="sentence-direction">Direction</Label>
              <Select
                value={direction}
                onValueChange={(v) => setDirection(v as 'zo-en' | 'en-zo' | 'both')}
              >
                <SelectTrigger id="sentence-direction" className="w-full">
                  <SelectValue placeholder={direction} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="zo-en">ZO → EN</SelectItem>
                  <SelectItem value="en-zo">EN → ZO</SelectItem>
                  <SelectItem value="both">Both</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex min-w-0 flex-col gap-2">
              <Label className="invisible max-sm:hidden" aria-hidden>
                Direction
              </Label>
              <Button
                type="submit"
                disabled={check.isPending || !zolaiText.trim()}
                className="w-full"
              >
                {check.isPending ? 'Checking…' : 'Check sentence'}
                <Sparkles className="size-4" aria-hidden />
              </Button>
            </div>
          </form>

          {result && (
            <Card className="mt-4 border-l-4 border-l-primary">
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-medium">Result</span>
                  <Badge variant={result.zvs_compliant ? 'default' : 'destructive'}>
                    {result.zvs_compliant ? 'ZVS compliant' : 'ZVS violation'}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">ZVS compliant</p>
                    <p className={result.zvs_compliant ? 'font-mono text-green-600 dark:text-green-400' : 'font-mono text-red-600 dark:text-red-400'}>
                      {result.zvs_compliant ? 'Yes' : 'No'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">SOV valid</p>
                    <p className={result.sov_valid ? 'font-mono text-green-600 dark:text-green-400' : 'font-mono text-red-600 dark:text-red-400'}>
                      {result.sov_valid ? 'Yes' : 'No'}
                    </p>
                  </div>
                </div>

                {result.gemini_verdict && (
                  <Alert className="border-border">
                    <AlertTitle>Gemini verdict</AlertTitle>
                    <AlertDescription>{result.gemini_verdict}</AlertDescription>
                  </Alert>
                )}
                {!result.gemini_verdict && (
                  <Alert className="border-border">
                    <AlertTitle>Model judgement unavailable</AlertTitle>
                    <AlertDescription>The response contained no Gemini verdict or model provenance.</AlertDescription>
                  </Alert>
                )}

                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Review status</span>
                  <span className="font-mono">{result.review_status}</span>
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Confidence</span>
                  <span className="font-mono">{result.gemini_confidence?.toFixed(2) ?? '—'}</span>
                </div>
              </div>
            </Card>
          )}

          {check.isError && <ErrorState error={check.error} compact />}

          {!result && !check.isPending && !check.isError && (
            <Empty
              title="No check yet"
              hint="Enter a Zolai sentence above and press Check. Results are stored with review_status='pending_review' — never auto-verified."
              icon={<AlertTriangle className="size-5" aria-hidden />}
            />
          )}
        </div>
      </Card>

      <Card>
        <div className="p-4 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <PageHeader
              heading="h2"
              title="All Translation Pairs"
              description={formatCount(total) + ' sentence checks stored'}
              icon={<List className="size-5" aria-hidden />}
            />
            <div className="form-toolbar">
              <Select
                value={listFilter}
                onValueChange={(v) => {
                  if (REVIEW_FILTERS.includes(v as ReviewFilter)) setListFilter(v as ReviewFilter)
                  setListOffset(0)
                }}
              >
                <SelectTrigger className="w-full sm:w-auto" aria-label="Review status">
                  <SelectValue placeholder={listFilter} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="pending_review">Pending Review</SelectItem>
                  <SelectItem value="verified">Verified</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                </SelectContent>
              </Select>
              <Select
                value={listDirection}
                onValueChange={(v) => {
                  if (DIRECTION_FILTERS.includes(v as DirectionFilter)) setListDirection(v as DirectionFilter)
                  setListOffset(0)
                }}
              >
                <SelectTrigger className="w-full sm:w-auto" aria-label="Direction">
                  <SelectValue placeholder={listDirection} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Directions</SelectItem>
                  <SelectItem value="zo-en">ZO → EN</SelectItem>
                  <SelectItem value="en-zo">EN → ZO</SelectItem>
                </SelectContent>
              </Select>
              <Button onClick={() => list.refetch()} disabled={list.isPending} className="w-full sm:w-auto">
                <RefreshCw className="size-4" /> Refresh
              </Button>
            </div>
          </div>

          {list.isPending && items.length === 0 ? (
            <div className="space-y-4">
              <div className="h-8 w-3/4 animate-pulse rounded bg-muted" />
              <div className="h-8 w-full animate-pulse rounded bg-muted" />
            </div>
          ) : list.isError ? (
            <ErrorState error={list.error} onRetry={() => void list.refetch()} />
          ) : items.length === 0 ? (
            <Empty
              title="No sentence pairs"
              hint="No sentence checks stored yet. Check a sentence above to create the first pair."
              icon={<List className="size-5" aria-hidden />}
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <DataTable
                  columns={columns}
                  rows={items}
                  rowKey={(row) => String(row.id)}
                  pageSize={listLimit}
                  serverLimit={listLimit}
                  rowsReach="limit"
                />
              </div>
              {hasMore && items.length > 0 && (
                <div className="flex justify-center">
                  <Button variant="outline" onClick={() => setListOffset((o) => o + listLimit)}>
                    Load more ({formatCount(listLimit)})
                  </Button>
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                Endpoint: <code className="font-mono">GET {SENTENCE_LIST_PATH}</code> — paginated ({formatCount(listLimit)} per page, offset {formatCount(listOffset)} of {formatCount(total)}).
              </p>
            </>
          )}
        </div>
      </Card>
    </div>
  )
}
