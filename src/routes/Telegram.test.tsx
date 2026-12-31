import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { Telegram } from './Telegram'

vi.mock('../features/telegram/components/BotList', () => ({
  BotList: () => <div data-panel="bot-list">Bot list</div>,
}))

vi.mock('../features/telegram/components/BotDetail', () => ({
  BotDetail: () => <div data-panel="bot-detail">Bot detail</div>,
}))

function renderAt(path: string): string {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/telegram" element={<Telegram />} />
        <Route path="/telegram/:botId" element={<Telegram />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('Telegram detail rendering', () => {
  it('renders the detail panel when the router supplies a positive integer bot id', () => {
    const html = renderAt('/telegram/42')

    expect(html).toContain('data-panel="bot-detail"')
    expect(html).not.toContain('data-panel="bot-list"')
  })

  it('keeps the list visible for the base route and invalid detail parameters', () => {
    expect(renderAt('/telegram')).toContain('data-panel="bot-list"')
    expect(renderAt('/telegram/not-a-bot')).toContain('data-panel="bot-list"')
    expect(renderAt('/telegram/42.5')).toContain('data-panel="bot-list"')
    expect(renderAt('/telegram/1e2')).toContain('data-panel="bot-list"')
    expect(renderAt('/telegram/+42')).toContain('data-panel="bot-list"')
  })
})
