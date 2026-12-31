import { renderToStaticMarkup } from 'react-dom/server'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BotList } from './BotList'
import type { Bot } from '../api'

const telegramBotPathMock = vi.hoisted(() =>
  vi.fn((botId: string | number) => `/registry-telegram-bot/${encodeURIComponent(String(botId))}`),
)

vi.mock('@/lib/routes', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/routes')>()
  return { ...actual, telegramBotPath: telegramBotPathMock }
})

function bot(overrides: Partial<Bot> = {}): Bot {
  return {
    id: 42,
    name: 'Zolai language bot',
    webhook_url: null,
    webhook_port: 8443,
    webhook_path: '/webhook/telegram',
    enable_webhook: false,
    rate_limit_per_minute: 30,
    status: 'stopped',
    admin_ids: [],
    superadmin_ids: [],
    allowed_groups: [],
    stats_total_users: 17,
    stats_active_24h: 3,
    stats_total_messages: 91,
    stats_messages_24h: 12,
    stats_errors_24h: 0,
    uptime_seconds: 0,
    created_at: '2026-12-29T00:00:00.000Z',
    updated_at: '2026-12-29T00:00:00.000Z',
    ...overrides,
  }
}

function render(bots: Bot[]): string {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  client.setQueryData(['telegram', 'bots'], bots)

  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/telegram']}>
        <BotList />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  telegramBotPathMock.mockClear()
})

describe('BotList detail navigation', () => {
  it('renders each bot name as the registry-derived detail destination', () => {
    const bots = [bot(), bot({ id: 7, name: 'Dictionary bot' })]

    const html = render(bots)

    expect(telegramBotPathMock).toHaveBeenCalledTimes(bots.length)
    expect(telegramBotPathMock).toHaveBeenNthCalledWith(1, 42)
    expect(telegramBotPathMock).toHaveBeenNthCalledWith(2, 7)
    expect(html).toContain('href="/registry-telegram-bot/42"')
    expect(html).toContain('href="/registry-telegram-bot/7"')
  })
})
