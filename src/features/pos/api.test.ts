import { afterEach, describe, expect, it, vi } from 'vitest'
import { createPos, fetchPosList, updatePos } from './api'

const ENTRY = {
  tag: 'n',
  label: 'Noun',
  description: null,
  zvs_example: null,
  example_gloss: null,
  active: 1,
}

afterEach(() => vi.unstubAllGlobals())

describe('POS transports', () => {
  it('reads the public POS registry', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ items: [ENTRY] }))
    vi.stubGlobal('fetch', fetchMock)
    await fetchPosList()
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/pos')
    expect((fetchMock.mock.calls[0]?.[1] as RequestInit).method).toBe('GET')
  })

  it('creates through POST and updates through PATCH', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => Response.json(ENTRY))
    vi.stubGlobal('fetch', fetchMock)
    await createPos({ tag: 'n', label: 'Noun' })
    await updatePos({ tag: 'n', label: 'Noun', active: 0 })

    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/admin/pos')
    expect((fetchMock.mock.calls[0]?.[1] as RequestInit).method).toBe('POST')
    expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/v1/admin/pos/n')
    expect((fetchMock.mock.calls[1]?.[1] as RequestInit).method).toBe('PATCH')
  })
})
