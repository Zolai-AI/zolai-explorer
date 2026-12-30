import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ASSISTANT_TIMEOUT_MS,
  adminAssistantChatBody,
  assistantChatPath,
  postAssistantChat,
  publicAssistantChatBody,
} from './api'
import { ApiError } from '../../lib/api'
import type { AssistantChatRequest } from './api'
import type { ProviderSelection } from '../../lib/schemas'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

const RETRIEVAL_ONLY = {
  answer: 'pasian means God',
  citations: [{ source: 'dictionary', ref: 'pasian', text: 'God', score: 0.9 }],
  tool_calls: [],
  turns: 1,
  provider: '',
  model: '',
  mode: 'retrieval_only',
  retrieval_only: true,
  latency_ms: 6,
  zvs: {},
  provider_error: '',
  loop_error: '',
  persisted_run_id: null,
}

let fetchMock: ReturnType<typeof vi.fn>

beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function lastCall(): [string, RequestInit] {
  return fetchMock.mock.calls.at(-1) as [string, RequestInit]
}

describe('assistantChatPath', () => {
  it('routes public chat to the anonymous-safe path', () => {
    // /assistant/chat is in rbac.PUBLIC_ROUTES — it must work with no key.
    expect(assistantChatPath('public')).toBe('/assistant/chat')
  })

  it('routes admin chat to the strict path', () => {
    expect(assistantChatPath('admin')).toBe('/admin/assistant/chat')
  })
})

describe('publicAssistantChatBody', () => {
  it('carries the message alone when nothing was chosen or pasted', () => {
    expect(publicAssistantChatBody('what is pasian?')).toEqual({ message: 'what is pasian?' })
  })

  it('includes provider and model but no body credential', () => {
    const body = publicAssistantChatBody('hi', { provider: 'row-a', model: 'model-1' })

    expect(body).toEqual({
      message: 'hi',
      provider: 'row-a',
      model: 'model-1',
    })
  })

  it('omits empty provider/model fields instead of sending blanks', () => {
    expect(publicAssistantChatBody('hi', { provider: '', model: '' })).toEqual({ message: 'hi' })
  })

  it('never sends user_provider — the client never names a vendor', () => {
    // A legacy caller that still holds a `user_provider` value must not be able
    // to smuggle it into the body: the target is always the catalog selection.
    const legacy = {
      provider: 'row-a',
      model: 'model-1',
      user_provider: 'a-vendor',
      api_key: 'test-key-placeholder',
      token: 'test-token-placeholder',
      authorization: 'Bearer test-token-placeholder',
    } as unknown as ProviderSelection

    const body = publicAssistantChatBody('hi', legacy)

    expect(body).toEqual({
      message: 'hi',
      provider: 'row-a',
      model: 'model-1',
    })
    expect(Object.keys(body)).not.toContain('user_provider')
    expect(JSON.stringify(body)).not.toContain('user_provider')
  })

  it('sends no body credentials over the public transport', async () => {
    fetchMock.mockResolvedValue(jsonResponse(RETRIEVAL_ONLY))

    const legacyPublicRequest = {
      message: 'hi',
      mode: 'public',
      selection: { provider: 'row-a', model: 'model-1' },
      credentials: { apiKey: 'test-key-placeholder', userProvider: 'custom-provider' },
      token: 'test-token-placeholder',
      authorization: 'Bearer test-token-placeholder',
    } as unknown as AssistantChatRequest
    await postAssistantChat(legacyPublicRequest)

    const [url, init] = lastCall()
    expect(url).toBe('/api/v1/assistant/chat')
    expect(JSON.parse(String(init.body))).toEqual({
      message: 'hi',
      provider: 'row-a',
      model: 'model-1',
    })
    expect(String(init.body)).not.toContain('user_provider')
    expect(String(init.body)).not.toContain('api_key')
    expect(String(init.body)).not.toContain('token')
    expect(String(init.body)).not.toContain('authorization')
  })
})

describe('adminAssistantChatBody', () => {
  it('retains the Core per-request api_key and user_provider contract', () => {
    expect(adminAssistantChatBody(
      'hi',
      { provider: 'row-a', model: 'model-1' },
      undefined,
      { apiKey: ' test-key-placeholder ', userProvider: ' custom-provider ' },
    )).toEqual({
      message: 'hi',
      provider: 'row-a',
      model: 'model-1',
      api_key: 'test-key-placeholder',
      user_provider: 'custom-provider',
    })
  })

  it('sends admin BYOK fields only to the admin route', async () => {
    fetchMock.mockResolvedValue(jsonResponse(RETRIEVAL_ONLY))
    await postAssistantChat({
      message: 'hi',
      mode: 'admin',
      credentials: { apiKey: 'test-key-placeholder', userProvider: 'custom-provider' },
    })

    const [url, init] = lastCall()
    expect(url).toBe('/api/v1/admin/assistant/chat')
    expect(JSON.parse(String(init.body))).toEqual({
      message: 'hi',
      api_key: 'test-key-placeholder',
      user_provider: 'custom-provider',
    })
  })
})

describe('postAssistantChat', () => {
  it('POSTs the message to the public route and parses citations', async () => {
    fetchMock.mockResolvedValue(jsonResponse(RETRIEVAL_ONLY))

    const res = await postAssistantChat({ message: 'what is pasian?' })

    const [url, init] = lastCall()
    expect(url).toBe('/api/v1/assistant/chat')
    expect(init.method).toBe('POST')
    expect(init.body).toBe('{"message":"what is pasian?"}')
    expect(res.retrieval_only).toBe(true)
    expect(res.citations[0].ref).toBe('pasian')
  })

  it('defaults to the public route when no mode is passed', async () => {
    fetchMock.mockResolvedValue(jsonResponse(RETRIEVAL_ONLY))

    await postAssistantChat({ message: 'pasian?' })

    expect(lastCall()[0]).toBe('/api/v1/assistant/chat')
  })

  it('POSTs to the admin route when asked', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ...RETRIEVAL_ONLY, retrieval_only: false }))

    await postAssistantChat({ message: 'hi', mode: 'admin' })

    const [url, init] = lastCall()
    expect(url).toBe('/api/v1/admin/assistant/chat')
    expect(init.method).toBe('POST')
  })

  it('asks for a longer budget than the default 15s (server allows 60s)', () => {
    // Regression guard: a slow retrieval answer must not surface as a
    // client-side timeout at the 15s default.
    expect(ASSISTANT_TIMEOUT_MS).toBeGreaterThan(15_000)
    expect(ASSISTANT_TIMEOUT_MS).toBeGreaterThan(60_000)
  })

  it('keeps retrieval_only=true through parsing so the UI can label honestly', async () => {
    fetchMock.mockResolvedValue(jsonResponse(RETRIEVAL_ONLY))

    const res = await postAssistantChat({ message: 'pasian?' })

    expect(res.retrieval_only).toBe(true)
    expect(res.provider).toBe('')
    expect(res.model).toBe('')
  })

  it('surfaces a 401 from the admin route as an ApiError', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ detail: 'admin role required' }, 401))

    await expect(postAssistantChat({ message: 'hi', mode: 'admin' })).rejects.toSatisfy(
      (err: unknown) => err instanceof ApiError && err.status === 401,
    )
  })
})
