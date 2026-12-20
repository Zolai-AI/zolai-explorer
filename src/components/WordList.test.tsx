/**
 * Word list (A–Z): letter filter, substring search, and clickable headwords.
 * Rendered through `react-dom/server` (no DOM), so interaction is covered by
 * the pure `filterWords` function and the markup pins the initial state and
 * the link wiring the browser needs.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { filterWords, WordList } from './WordList'

vi.mock('../features/word/api', () => ({
  useWordList: vi.fn(),
}))

import { useWordList } from '../features/word/api'

const mockedUseWordList = useWordList as ReturnType<typeof vi.fn>

function render(ui: React.ReactElement): string {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('filterWords — letter and search narrow the headword list', () => {
  const WORDS = ['ning', 'nung', 'nungzui', 'pasian', 'tapa', 'thupha']

  it('returns all words when nothing is selected', () => {
    expect(filterWords(WORDS, null, '')).toEqual(WORDS)
  })

  it('filters by leading letter (case-insensitive)', () => {
    expect(filterWords(WORDS, 'N', '')).toEqual(['ning', 'nung', 'nungzui'])
    expect(filterWords(WORDS, 'n', '')).toEqual(['ning', 'nung', 'nungzui'])
    expect(filterWords(WORDS, 'P', '')).toEqual(['pasian'])
  })

  it('filters by substring search (case-insensitive)', () => {
    expect(filterWords(WORDS, null, 'ung')).toEqual(['nung', 'nungzui'])
    expect(filterWords(WORDS, null, 'PHA')).toEqual(['thupha'])
  })

  it('combines letter and search', () => {
    expect(filterWords(WORDS, 'N', 'zui')).toEqual(['nungzui'])
    expect(filterWords(WORDS, 'T', 'thu')).toEqual(['thupha'])
  })

  it('returns an empty list when nothing matches', () => {
    expect(filterWords(WORDS, 'Z', '')).toEqual([])
    expect(filterWords(WORDS, null, 'zzz')).toEqual([])
  })
})

describe('WordList — initial render (no letter, no search)', () => {
  beforeEach(() => {
    mockedUseWordList.mockReturnValue({
      data: ['ning', 'nung', 'pasian'],
      isPending: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders the A–Z selector, search box, and a hint instead of the list', () => {
    const html = render(<WordList />)
    expect(html).toContain('Word list (A–Z)')
    expect(html).toContain('Pick a letter (A–Z) or type to browse the dictionary.')
    expect(html).toContain('3 of 3')
    // Every letter button A–Z is present.
    for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
      expect(html).toContain(`>${letter}</button>`)
    }
    // Search input is present.
    expect(html).toContain('id="word-list-search"')
    // No word links render until a letter or search is chosen.
    expect(html).not.toContain('/word/ning')
    expect(html).not.toContain('/word/pasian')
  })

  it('renders the loading skeleton while fetching', () => {
    mockedUseWordList.mockReturnValue({
      data: undefined,
      isPending: true,
      isError: false,
      error: null,
      refetch: vi.fn(),
    })
    const html = render(<WordList />)
    expect(html).toContain('Loading…')
    expect(html).not.toContain('/word/ning')
  })

  it('renders an error state with a retry button on failure', () => {
    mockedUseWordList.mockReturnValue({
      data: undefined,
      isPending: false,
      isError: true,
      error: { message: 'boom' } as Error,
      refetch: vi.fn(),
    })
    const html = render(<WordList />)
    expect(html).toContain('Failed')
    expect(html).toContain('Retry')
  })
})
