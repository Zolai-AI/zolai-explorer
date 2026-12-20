/**
 * Word list (A–Z): an alphabetical browser for every distinct dictionary
 * headword, alongside a free-text search. Clicking a word opens its explorer
 * panel (`/word/{w}`).
 *
 * Data comes from `useWordList` (all distinct words, cached per session). The
 * list only renders once a letter or search term is chosen, so we never mount
 * thousands of buttons at once; the letter + search filters bound the set.
 */

import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search } from 'lucide-react'
import { useWordList } from '../features/word/api'
import { wordPath } from '../lib/routes'
import { Card } from '../components/Card'
import { Empty } from '../components/Empty'
import { ErrorState } from '../components/ErrorState'
import { Input } from '../components/ui/input'
import { Button } from '../components/ui/button'
import { Badge } from '../components/ui/badge'
import { Skeleton } from '../components/Skeleton'

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')

/** Filter the full headword list by an optional leading letter and/or a
 * substring search (both case-insensitive). Pure and DOM-free. */
export function filterWords(
  words: string[],
  letter: string | null,
  query: string,
): string[] {
  let list = words
  if (letter) {
    const prefix = letter.toLowerCase()
    list = list.filter((w) => w.toLowerCase().startsWith(prefix))
  }
  const q = query.trim().toLowerCase()
  if (q) list = list.filter((w) => w.includes(q))
  return list
}

export function WordList() {
  const { data: words, isPending, isError, error, refetch } = useWordList()
  const [letter, setLetter] = useState<string | null>(null)
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => filterWords(words ?? [], letter, query), [
    words,
    letter,
    query,
  ])

  const total = words?.length ?? 0
  const matches = filtered.length
  const filtering = letter !== null || query.trim() !== ''

  // While the full dictionary is loading, show a skeleton of the controls.
  if (isPending) {
    return (
      <Card title="Word list (A–Z)" subtitle="All dictionary headwords">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap gap-1 mb-2" aria-label="Filter by first letter" aria-busy="true">
              <Button size="xs" variant="outline" disabled className="h-8 w-8">
                All
              </Button>
              {LETTERS.map((l) => (
                <Button key={l} size="xs" variant="outline" disabled className="h-8 w-8">
                  {l}
                </Button>
              ))}
            </div>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input id="word-list-search" placeholder="Search words…" disabled className="h-10 pl-9" />
            </div>
          </div>
          <Badge variant="outline" className="animate-pulse">
            Loading…
          </Badge>
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-10 w-1/2" />
        </div>
      </Card>
    )
  }

  if (isError) {
    return (
      <Card title="Word list (A–Z)" subtitle="All dictionary headwords">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap gap-1 mb-2" aria-label="Filter by first letter">
              <Button
                size="xs"
                variant="outline"
                className="h-8 w-8"
                onClick={() => setLetter(null)}
              >
                All
              </Button>
              {LETTERS.map((l) => (
                <Button
                  key={l}
                  size="xs"
                  variant="outline"
                  className="h-8 w-8"
                  onClick={() => setLetter(letter === l ? null : l)}
                >
                  {l}
                </Button>
              ))}
            </div>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                id="word-list-search"
                placeholder="Search words…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="h-10 pl-9"
              />
            </div>
          </div>
          <Badge variant="destructive">Failed</Badge>
          <Button size="xs" variant="outline" onClick={() => void refetch()}>
            Retry
          </Button>
        </div>
        <ErrorState error={error} compact />
      </Card>
    )
  }

  return (
    <Card
      title="Word list (A–Z)"
      subtitle={`${total.toLocaleString()} headwords${filtering ? ` • ${matches.toLocaleString()} showing` : ''}`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap gap-1 mb-2" aria-label="Filter by first letter">
            <Button
              size="xs"
              variant={letter === null ? 'default' : 'outline'}
              className="h-8 w-8"
              onClick={() => setLetter(null)}
            >
              All
            </Button>
            {LETTERS.map((l) => (
              <Button
                key={l}
                size="xs"
                variant={letter === l ? 'default' : 'outline'}
                className="h-8 w-8"
                onClick={() => setLetter(letter === l ? null : l)}
              >
                {l}
              </Button>
            ))}
          </div>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              id="word-list-search"
              placeholder="Search words…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-10 pl-9"
            />
          </div>
          {!filtering && (
            <p className="mt-2 text-xs text-muted-foreground">
              Pick a letter (A–Z) or type to browse the dictionary.
            </p>
          )}
        </div>
        <Badge variant="outline">{matches} of {total}</Badge>
      </div>

      {!filtering ? (
        <Empty
          title="No words selected"
          hint="Choose a letter above or type in the search box to list headwords."
        />
      ) : matches === 0 ? (
        <Empty
          title="No words match"
          hint={query ? `Try a different search than “${query}”.` : `No headwords start with “${letter}”.`}
        />
      ) : (
        <div className="grid gap-1 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8">
          {filtered.map((w) => (
            <Button
              key={w}
              asChild
              variant="outline"
              size="xs"
              className="h-10 text-left justify-start font-mono text-sm"
            >
              <Link to={wordPath(w)}>{w}</Link>
            </Button>
          ))}
        </div>
      )}
    </Card>
  )
}
