/**
 * Telegram Bot Management page — admin panel for bot lifecycle and stats.
 */

import { BotList } from '@/features/telegram/components/BotList'
import { BotDetail } from '@/features/telegram/components/BotDetail'
import { Routes } from '@/lib/routes'
import { useLocation } from 'react-router-dom'

export function Telegram() {
  const location = useLocation()
  const botId = location.pathname.split('/').pop()
  const showDetail = botId && !isNaN(Number(botId)) && location.pathname.startsWith('/telegram/')

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Telegram Bots</h1>
          <p className="text-muted-foreground text-sm">
            Admin panel for managing Telegram bots connected to Zolai services.
          </p>
        </div>
      </div>

      {showDetail && Number(botId) > 0 ? (
        <BotDetail />
      ) : (
        <BotList />
      )}
    </div>
  )
}
