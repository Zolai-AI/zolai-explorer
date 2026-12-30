import { afterEach, describe, expect, it, vi } from 'vitest'
import { postSemanticSearch } from './api'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('postSemanticSearch', () => {
  it('uses the frozen retrieval contract and carries an optional source filter', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ query: 'pasian', results: [] }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }))
    vi.stubGlobal('fetch', fetchMock)

    await postSemanticSearch({ query: 'pasian', limit: 10, source_filter: ['dictionary'] })

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/v1/retrieval/search')
    expect(init.method).toBe('POST')
    expect(JSON.parse(String(init.body))).toEqual({
      query: 'pasian',
      limit: 10,
      source_filter: ['dictionary'],
    })
  })

  it('omits an empty source filter', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ query: 'gam', results: [] }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }))
    vi.stubGlobal('fetch', fetchMock)

    await postSemanticSearch({ query: 'gam', limit: 20, source_filter: [] })
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit
    expect(JSON.parse(String(init.body))).toEqual({ query: 'gam', limit: 20 })
  })
})
