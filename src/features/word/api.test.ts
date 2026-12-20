import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_EVIDENCE_LIMIT,
  DEFAULT_RELATED_LIMIT,
  DEFAULT_WORD_LIMIT,
  EVIDENCE_LIMIT_CHOICES,
  LIMITED_WORD_SUB_RESOURCES,
  RELATED_LIMIT_CHOICES,
  SPEAK_TIMEOUT_MS,
  SUB_RESOURCE_ENDPOINT,
  WORD_LIMIT_CHOICES,
  WORD_SUB_RESOURCES,
  coerceWordLimit,
  defaultWordLimit,
  extractHeadwords,
  speakWord,
  wordKey,
  wordLimitChoices,
} from './api'
import { resolvePageSize } from '../../lib/datatable'

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

let fetchMock: ReturnType<typeof vi.fn>

beforeEach(() => {
  fetchMock = vi.fn(async () => json({ word: 'pasian', contexts: [] }))
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('word limit choices', () => {
  it('offers the shared choices, with evidence and related ceilings of their own', () => {
    expect(wordLimitChoices('contexts')).toBe(WORD_LIMIT_CHOICES)
    expect(wordLimitChoices('collocations')).toBe(WORD_LIMIT_CHOICES)
    expect(wordLimitChoices('patterns')).toBe(WORD_LIMIT_CHOICES)
    expect(wordLimitChoices('forms')).toBe(WORD_LIMIT_CHOICES)
    expect(wordLimitChoices('evidence')).toBe(EVIDENCE_LIMIT_CHOICES)
    expect(wordLimitChoices('related')).toBe(RELATED_LIMIT_CHOICES)
    expect(Math.max(...EVIDENCE_LIMIT_CHOICES)).toBe(200)
    expect(Math.max(...RELATED_LIMIT_CHOICES)).toBe(50)
    expect(Math.max(...WORD_LIMIT_CHOICES)).toBe(100)
  })

  it('uses each route\\u2019s documented server default', () => {
    expect(defaultWordLimit('contexts')).toBe(DEFAULT_WORD_LIMIT)
    expect(defaultWordLimit('evidence')).toBe(DEFAULT_EVIDENCE_LIMIT)
    expect(defaultWordLimit('related')).toBe(DEFAULT_RELATED_LIMIT)
  })

  it('maps every sub-resource tab to its registry endpoint', () => {
    expect(SUB_RESOURCE_ENDPOINT.contexts).toBe('word.contexts')
    expect(SUB_RESOURCE_ENDPOINT.collocations).toBe('word.collocations')
    expect(SUB_RESOURCE_ENDPOINT.patterns).toBe('word.patterns')
    expect(SUB_RESOURCE_ENDPOINT.evidence).toBe('word.evidence')
    expect(SUB_RESOURCE_ENDPOINT.forms).toBe('word.forms')
    expect(SUB_RESOURCE_ENDPOINT.related).toBe('word.related')
  })
})

describe('coerceWordLimit', () => {
  it('keeps a listed choice as given', () => {
    expect(coerceWordLimit(50, 'contexts')).toBe(50)
    expect(coerceWordLimit('100', 'contexts')).toBe(100)
    expect(coerceWordLimit(200, 'evidence')).toBe(200)
  })

  it('clamps an over-large value to the route cap instead of letting the API 422', () => {
    expect(coerceWordLimit(500, 'contexts')).toBe(100)
    expect(coerceWordLimit(500, 'evidence')).toBe(200)
    expect(coerceWordLimit(500, 'related')).toBe(50)
  })

  it('never returns below 1, which the API rejects', () => {
    expect(coerceWordLimit(0, 'contexts')).toBe(DEFAULT_WORD_LIMIT)
    expect(coerceWordLimit(-10, 'contexts')).toBe(DEFAULT_WORD_LIMIT)
  })

  it('falls back to that route default for junk input', () => {
    expect(coerceWordLimit('abc', 'contexts')).toBe(DEFAULT_WORD_LIMIT)
    expect(coerceWordLimit(null, 'evidence')).toBe(DEFAULT_EVIDENCE_LIMIT)
    // 200 is the evidence cap but not the 100-capped routes' cap: it clamps.
    expect(coerceWordLimit(200, 'contexts')).toBe(100)
  })

  it('truncates a fractional value', () => {
    expect(coerceWordLimit(20.9, 'contexts')).toBe(20)
  })
})

describe('wordKey', () => {
  it('normalises the word for cache keys and requests', () => {
    expect(wordKey('  Pasian ')).toBe('pasian')
    expect(wordKey('')).toBe('')
  })
})

describe('limit travels in the query string', () => {
  it('is the documented parameter name \\u2014 never page_size', async () => {
    const { queryLimitPath } = await import('../../lib/endpoints')
    const path = queryLimitPath('word.contexts', { word: 'pasian' }, 20)
    expect(path).toBe('/word/pasian/contexts?limit=20')
    expect(path).not.toContain('page_size')
  })

  it('is declared as a query limit on every limit-bearing sub-resource route', async () => {
    const { ENDPOINTS_BY_ID } = await import('../../lib/endpoints')
    for (const key of LIMITED_WORD_SUB_RESOURCES) {
      const id = SUB_RESOURCE_ENDPOINT[key]
      expect(ENDPOINTS_BY_ID[id].limit, id).toBe('query')
    }
  })

  it('does not claim a query limit for the morphology breakdown', async () => {
    const { ENDPOINTS_BY_ID } = await import('../../lib/endpoints')
    expect(ENDPOINTS_BY_ID[SUB_RESOURCE_ENDPOINT.morphology].limit).toBe('none')
  })
})

/**
 * `/word` tables page the fetched rows client-side using **these same numbers**,
 * and the initial page size is the tab's default limit. If a default ever left
 * its choice list, `resolvePageSize` would silently coerce it to the first
 * choice and the pager would disagree with the limit control again — the exact
 * complaint in issue #23 ("pager shows 10 while the limit suggests 20").
 */
describe('a tab default is always an offerable page size', () => {
  it.each(WORD_SUB_RESOURCES.map((sub) => [sub.key] as const))(
    'resolves %s without falling back',
    (sub) => {
      const choices = wordLimitChoices(sub)
      const fallback = choices[0] ?? 10
      expect(resolvePageSize(defaultWordLimit(sub), choices, fallback)).toBe(defaultWordLimit(sub))
    },
  )

  it('keeps the shared word-page default inside the shared choices', () => {
    expect(WORD_LIMIT_CHOICES).toContain(DEFAULT_WORD_LIMIT)
  })
})

describe('extractHeadwords — unique, sorted headwords from fillAllWords', () => {
  it('deduplicates, trims, and sorts the headwords', () => {
    expect(
      extractHeadwords({
        words_processed: 5,
        results: [
          { word: '  Pasian ', stem: '', prefix: '', suffix: '', root: '', pos: '', morphemes: [], meaning: '', particle: '' },
          { word: 'nung', stem: '', prefix: '', suffix: '', root: '', pos: '', morphemes: [], meaning: '', particle: '' },
          { word: 'Pasian', stem: '', prefix: '', suffix: '', root: '', pos: '', morphemes: [], meaning: '', particle: '' },
          { word: '', stem: '', prefix: '', suffix: '', root: '', pos: '', morphemes: [], meaning: '', particle: '' },
          { word: null as unknown as string, stem: '', prefix: '', suffix: '', root: '', pos: '', morphemes: [], meaning: '', particle: '' },
        ],
      }),
    ).toEqual(['nung', 'Pasian'])
  })

  it('returns an empty list for no results', () => {
    expect(extractHeadwords({ words_processed: 0, results: [] })).toEqual([])
  })
})

describe('speakWord — POST /tts/synthesize transport', () => {
  it('POSTs the word with the default voice and language', async () => {
    fetchMock.mockImplementation(async () =>
      json({
        success: true,
        audio_url: '/api/v1/tts/audio/tts-w.wav',
        duration_seconds: 1.2,
        voice: 'zolai-default',
        language: 'ctd',
      }),
    )

    const res = await speakWord({ text: 'pasian' })

    const [url, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit]
    expect(url).toBe('/api/v1/tts/synthesize')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body as string)).toMatchObject({
      text: 'pasian',
      voice: 'zolai-default',
      language: 'ctd',
      speed: 1.0,
      format: 'wav',
    })
    expect(res.success).toBe(true)
  })

  it('keeps the request alive past the old 15s default (85s window)', async () => {
    vi.useFakeTimers()
    try {
      let failure: unknown = null
      let settled = false
      fetchMock.mockImplementation(
        async (_url: string, init: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            // Mimic a cold/slow CPU model load: only the timeout aborts it.
            init.signal?.addEventListener('abort', () => {
              reject(new DOMException('The operation was aborted.', 'AbortError'))
            })
          }),
      )

      speakWord({ text: 'pasian' }).then(
        () => {
          settled = true
        },
        (err: unknown) => {
          failure = err
          settled = true
        },
      )

      // The old 15s default would have aborted here; the request must still
      // be pending 20s in.
      await vi.advanceTimersByTimeAsync(20_000)
      expect(settled).toBe(false)

      // Past the speak window it must fail with an honest timeout, not hang.
      await vi.advanceTimersByTimeAsync(SPEAK_TIMEOUT_MS)
      expect(settled).toBe(true)
      expect(failure).toMatchObject({ kind: 'timeout' })
    } finally {
      vi.useRealTimers()
    }
  })
})