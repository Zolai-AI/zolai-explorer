/**
 * Dictionary page — professional Zolai↔English dictionary.
 *
 * Reads are public (GET /api/v1/dictionary/*). All lists are paginated
 * (limit/offset) — no unbounded lists. Each row shows IPA and a speak
 * (TTS) button. No mock data; empty states come from the live API.
 */

import { useState } from 'react'
import { List, Loader2, Speaker } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { useDictionaryList, useDictionarySearch } from '../features/dictionary/api'
import { peekCachedSpeak, resolveCachedSpeak } from '../features/tts/api'
import { Card } from '../components/Card'
import { DataTable, type Column } from '../components/DataTable'
import { Empty } from '../components/Empty'
import { ErrorState } from '../components/ErrorState'
import { Notice } from '../components/Notice'
import { PageHeader } from '../components/PageHeader'
import { Skeleton } from '../components/Skeleton'
import { SpeakAudio, useSpeakPlayback } from '../components/SpeakAudio'
import { isApiError } from '../lib/api'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select'
import { formatCount } from '../lib/format'
import { Badge } from '../components/ui/badge'
import { ENDPOINTS_BY_ID, publicPath } from '../lib/endpoints'
import type { DictionaryEntry } from '../lib/schemas'

const DICTIONARY_LIST_PATH = publicPath(ENDPOINTS_BY_ID['dictionary.list'])
const DICTIONARY_SEARCH_PATH = publicPath(ENDPOINTS_BY_ID['dictionary.search'])

export function Dictionary() {
  const [searchParams] = useSearchParams()
  const [query, setQuery] = useState(searchParams.get('q') ?? '')
  const [dir, setDir] = useState<'zo-en' | 'en-zo' | 'both'>(
    (searchParams.get('dir') as any) ?? 'both',
  )
  const [limit, setLimit] = useState(20)
  const [offset, setOffset] = useState(0)

  const data = query
    ? useDictionarySearch(query, dir, limit, offset)
    : useDictionaryList(limit, offset)
  const playback = useSpeakPlayback()
  const [speakingKey, setSpeakingKey] = useState<string | null>(null)
  const [speakPending, setSpeakPending] = useState(false)
  const [speakError, setSpeakError] = useState<string | null>(null)
  const [playError, setPlayError] = useState<string | null>(null)

  const handleSpeak = async (row: DictionaryEntry) => {
    if (!row.zolai.trim() || speakPending) return
    const key = `${row.zolai}|${row.english}`
    setSpeakError(null)
    setPlayError(null)
    const input = {
      text: row.zolai,
      voice: 'zolai-default',
      language: 'ctd',
      speed: 1.0,
      format: 'wav',
    }
    const cached = peekCachedSpeak(input)
    if (cached) {
      setSpeakingKey(key)
      playback.attachAndPlay(cached.playableUrl, cached.blobUrl)
      return
    }
    setSpeakPending(true)
    try {
      const result = await resolveCachedSpeak(input)
      if (result.success && result.playableUrl) {
        setSpeakingKey(key)
        playback.attachAndPlay(result.playableUrl, result.blobUrl)
      } else {
        setSpeakError(result.error ?? 'Synthesis returned no audio.')
      }
    } catch (err) {
      setSpeakError(isApiError(err) ? err.message : 'Synthesis failed.')
    } finally {
      setSpeakPending(false)
    }
  }

  if (data.isError) {
    return <ErrorState error={data.error} onRetry={() => data.refetch()} />
  }

  const entries = data.data?.items ?? []
  const total = data.data?.total ?? 0
  const hasMore = data.data?.has_more ?? false

  const columns: Column<DictionaryEntry>[] = [
    {
      key: 'zolai',
      header: 'Zolai',
      cell: (row: DictionaryEntry) => (
        <div className="font-mono font-semibold">{row.zolai}</div>
      ),
    },
    {
      key: 'english',
      header: 'English',
      cell: (row: DictionaryEntry) => <span>{row.english}</span>,
    },
    {
      key: 'pos',
      header: 'POS',
      cell: (row: DictionaryEntry) => (
        <span className="text-xs font-mono text-muted-foreground">
          {row.pos || '—'}
        </span>
      ),
    },
    {
      key: 'ipa',
      header: 'IPA',
      cell: (row: DictionaryEntry) =>
        row.ipa ? (
          <span className="text-xs font-mono text-primary">
            /{row.ipa}/
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      key: 'review_status',
      header: 'Review',
      cell: (row: DictionaryEntry) => (
        <Badge
          variant={
            row.review_status === 'verified'
              ? 'default'
              : row.review_status === 'rejected'
                ? 'destructive'
                : 'secondary'
          }

        >
          {row.review_status?.replace('_', ' ') || '—'}
        </Badge>
      ),
    },
    {
      key: 'speak',
      header: 'Speak',
      cell: (row: DictionaryEntry) => {
        const key = `${row.zolai}|${row.english}`
        const busy = speakingKey === key && (speakPending || playback.playing)
        return (
          <Button
            variant="outline"
            size="sm"
            className="max-lg:h-10"
            aria-label={
              speakingKey === key && playback.audioSrc
                ? `Replay ${row.zolai}`
                : `Speak ${row.zolai}`
            }
            onClick={() => void handleSpeak(row)}
            disabled={!row.zolai || speakPending}
          >
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Speaker className="size-4" aria-hidden />}
          </Button>
        )
      },
    },
  ]

  return (
    <div className="space-y-4">
      <PageHeader
        title="Dictionary"
        description="Zolai↔English entries with IPA, POS, and speak."
        hint="Lists are server-paginated. A missing field is shown empty rather than guessed."
        icon={<List className="size-5" aria-hidden />}
      />

      <Card className="overflow-hidden">
        <div className="p-4 space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <div className="form-field sm:flex-1">
              <Label htmlFor="dict-query">Search</Label>
              <Input
                id="dict-query"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Zolai headword or English translation"
              />
            </div>
            <div className="form-field sm:w-36">
              <Label htmlFor="dict-dir">Direction</Label>
              <Select
                value={dir}
                onValueChange={(v) => setDir(v as 'zo-en' | 'en-zo' | 'both')}
              >
                <SelectTrigger id="dict-dir" className="w-full">
                  <SelectValue placeholder={dir} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="both">Both</SelectItem>
                  <SelectItem value="zo-en">ZO → EN</SelectItem>
                  <SelectItem value="en-zo">EN → ZO</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>{formatCount(total)}</span>
              <span>entries</span>
            </div>
            <Select
              value={String(limit)}
              onValueChange={(v) => {
                setLimit(Number(v))
                setOffset(0)
              }}
            >
              <SelectTrigger className="w-full sm:w-20" aria-label="Rows per page">
                <SelectValue placeholder={String(limit)} />
              </SelectTrigger>
              <SelectContent>
                {[10, 20, 50, 100].map((choice) => (
                  <SelectItem key={String(choice)} value={String(choice)}>
                    {String(choice)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>

      {data.isPending && entries.length === 0 ? (
        <div className="space-y-4">
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-1/2" />
        </div>
      ) : entries.length === 0 ? (
        <Empty
          title="No entries found"
          hint={
            <p>
              No dictionary entries match <code className="font-mono">{query || '(none)'}</code>{' '}
              in direction <code className="font-mono">{dir}</code>. Try another query or browse the list.
            </p>
          }
        >
          {query && (
            <Button variant="outline" onClick={() => setQuery('')}>
              Clear search
            </Button>
          )}
        </Empty>
      ) : (
        <DataTable
          columns={columns}
          rows={entries as DictionaryEntry[]}
          rowKey={(row) => `${row.zolai}|${row.english}`}
          pageSize={limit}
          serverLimit={limit}
          rowsReach="limit"
        />
      )}

      {hasMore && entries.length > 0 && (
        <div className="flex justify-center">
          <Button variant="outline" onClick={() => setOffset((o) => o + limit)}>
            Load more ({formatCount(limit)})
          </Button>
        </div>
      )}

      <SpeakAudio
        audioRef={playback.audioRef}
        audioSrc={playback.audioSrc}
        playback={playback}
        onError={setPlayError}
      />
      {(speakError || playError) && (
        <Notice tone="danger" title="Speak failed">
          {speakError ?? playError}
        </Notice>
      )}

      <p className="text-xs text-muted-foreground">
        Endpoint: <code className="font-mono">{query ? DICTIONARY_SEARCH_PATH : DICTIONARY_LIST_PATH}</code> — paginated ({formatCount(limit)}
        per page, offset {formatCount(offset)} of {formatCount(total)}).
      </p>
    </div>
  )
}
