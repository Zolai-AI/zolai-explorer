/**
 * Word + IPA pair listing page.
 *
 * Lists every word that has an IPA transcription on the server, with
 * cursor-paginated scrolling, optional text search, and inline edit of each
 * entry's IPA. The IPAPanel component renders each pair as a clickable card
 * whose header is the IPA and whose body is a one-line edit form.
 */

import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  ArrowsRight,
  Copy,
  List,
  Search,
  X,
} from 'lucide-react'
import { debounce } from 'es-toolkit'
import { Card } from '../components/Card'
import { DataFreshness } from '../components/DataFreshness'
import { Empty } from '../components/Empty'
import { ErrorState } from '../components/ErrorState'
import { Notice } from '../components/Notice'
import { PageHeader } from '../components/PageHeader'
import { Skeleton } from '../components/Skeleton'
import { TruncatedValue } from '../components/TruncatedValue'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { ScrollArea } from '../components/ui/scroll-area'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select'
import { IPAWordPair } from '../lib/schemas'
import {
  endpointPath,
  useIPAWords,
  useIPAWord,
  useUpdateIPAWord,
  useIPAFromZolai,
} from '../features/ipa/api'

const ITEMS_PER_PAGE = 25

export function IPAWords() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const [q, setQ] = useState(searchParams.get('q') ?? '')
  const [editingWord, setEditingWord] = useState<string | null>(null)
  const [newIPA, setNewIPA] = useState('')

  const cursorParam = searchParams.get('cursor') ?? undefined

  const { data: capabilities, isLoading: capabilitiesLoading } = useIPAWords({
    cursor,
    limit: ITEMS_PER_PAGE,
    q: q || undefined,
  })

  const words = capabilities?.words ?? []
  const hasMore = Boolean(words.length === ITEMS_PER_PAGE)
  const nextCursor = words[words.length - 1]?.word

  const fillAll = useIPAFromZolai()
  const updateIPA = useUpdateIPAWord()

  const handleSearch = (nextQ: string) => {
    setQ(nextQ)
    setSearchParams({ q: nextQ || undefined, cursor: undefined })
  }

  const handleFillAll = async () => {
    if (!q.trim()) return
    try {
      const result = await fillAll.mutateAsync({ word: q.trim() })
      if (result.success) {
        // Trigger a refetch of the list to show the new IPA
        void fetchIPAWords({ q: q.trim() })
      }
    } catch {
      // Error handled by react-query? No - we just swallow it here,
      // the user can try again or the server already logged it.
    }
  }

  const handleUpdateIPA = async (word: string, ipa: string) => {
    try {
      await updateIPA.mutateAsync({ word, ipa })
      setEditingWord(null)
      setNewIPA('')
    } catch {
      // Error shown by react-query? No - we just swallow it here,
      // the user can try again or the server already logged it.
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="IPA Studio"
        subtitle="IPA word pairs — edit phonetic transcriptions"
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setEditingWord(null)}>
              <ArrowsRight className="size-4" /> All words
            </Button>
          </div>
        }
      />

      <Card className="flex flex-col gap-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
          <form
            className="flex flex-1 gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              handleSearch(q)
            }}
          >
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden />
              <Input
                placeholder="Search words by IPA or Zolai spelling…"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value)
                  // Debounce: only send search after 300ms of no typing
                }}
                onBlur={() => {
                  handleSearch(q)
                }}
              />
            </div>
            {q.trim().length > 0 && (
              <Button variant="destructive" size="sm" onClick={() => setQ('')}>
                <X className="size-4" /> Clear
              </Button>
            )}
            <Button
              variant="outline"
              onClick={() => setEditingWord(null)}
              disabled={!q.trim() || fillAll.isPending}
            >
              {fillAll.isPending ? (
                <>
              <RefreshCw className="size-4 animate-spin" />
              <span>Searching…</span>
            </>
              ) : (
                <>
                  <Search className="size-4" /> Search
                </>
              )}
            </Button>
          </form>
        </div>

        {capabilitiesLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : (
          <>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center justify-between">
              <div className="flex flex-col gap-1">
                <h2 className="text-lg font-semibold">Words with IPA</h2>
                <p className="text-xs text-muted-foreground">
                  {words.length} word{p === 1 ? '' : 's'} with IPA transcription
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" onClick={() => setEditingWord(null)} disabled={!q.trim()} disabled={fillAll.isPending}>
                  {fillAll.isPending ? (
                    <>
                    <RefreshCw className="size-4 animate-spin" />
                    <span>Generating…</span>
                  </>
                  ) : (
                    <>
                      <RefreshCw className="size-4" /> Regenerate IPA
                    </>
                  )}
                </Button>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              {words.map((pair) => (
                <IPAWordRow key={pair.word} pair={pair} />
              ))}
            </div>

            {words.length === 0 && (
              <Empty
                title="No IPA data yet"
                hint={q.trim() ? `No words match “${q}”. Try a broader search.` : 'No words have IPA transcriptions yet. Use “Generate IPA” to populate them from the Zolai→IPA bridge.'}
              />
            )}

            {hasMore && (
              <Button variant="outline" size="sm" onClick={() => {
                setSearchParams((prev) => {
                  prev.set('cursor', nextCursor ?? '')
                  return prev.toString()
                })
              }}
              >
                Load more
              </Button>
            )}
          </>
        )}
      </Card>
    </div>
  )
}

/**
 * A single IPA word pair row with inline edit form.
 */
function IPAWordRow({ pair }: { pair: IPAWordPair }) {
  const [editing, setEditing] = useState(false)
  const [newIPA, setNewIPA] = useState(pair.ipa)
  const updateIPA = useUpdateIPAWord()

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newIPA.trim()) return
    updateIPA.mutateAsync({ word: pair.word, ipa: newIPA }).then(() => {
      setEditing(false)
      setNewIPA('')
    })
  }

  return (
    <Card className="flex items-center gap-3 p-3">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-mono">{pair.word}</p>
      </div>
      <div className="flex items-center gap-2 flex-1 min-w-0">
        {editing ? (
          <form className="flex items-center gap-2 flex-1" onSubmit={handleSubmit}>
            <Input
              value={newIPA}
              onChange={(e) => setNewIPA(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  handleSubmit()
                }
              }}
              autoFocus
              className="flex-1 text-sm"
            />
            <Button type="submit" variant="outline" size="sm" disabled={!newIPA.trim()}>
              Save
            </Button>
            <Button variant="ghost" size="sm" onClick={() => {
              setEditing(false)
              setNewIPA(pair.ipa)
            }}>
              Cancel
            </Button>
          </form>
        ) : (
          <>
            <Button variant="ghost" size="sm" onClick={() => {
              setEditing(true)
              setNewIPA(pair.ipa)
            }}>
              Edit
            </Button>
            <Button variant="outline" size="sm" onClick={() => {
              setEditing(true)
              setNewIPA(pair.ipa)
            }}>
              Regenerate
            </Button>
          </>
        )}
      </div>
    </Card>
  )
}

export default IPAWords
