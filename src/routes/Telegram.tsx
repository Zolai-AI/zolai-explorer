/**
 * Telegram Bot Management page — admin panel for bot lifecycle and stats.
 */

import { BotList } from '@/features/telegram/components/BotList'
import { BotDetail } from '@/features/telegram/components/BotDetail'
import { useLocation } from 'react-router-dom'
import { Bot } from 'lucide-react'
import { PageHeader } from '../components/PageHeader'

export function Telegram() {
  const location = useLocation()
  const botId = location.pathname.split('/').pop()
  const showDetail = botId && !isNaN(Number(botId)) && location.pathname.startsWith('/telegram/')

  return (
    <div className="space-y-4">
      <PageHeader
        title="Telegram bots"
        icon={<Bot className="size-5" aria-hidden />}
        description="Manage bots connected to Zolai services."
        hint="Scoped to your server role. Bot tokens are write-only — this screen never echoes a pasted secret back."
      />

      {showDetail && Number(botId) > 0 ? (
        <BotDetail />
      ) : (
        <BotList />
      )}
    </div>
  )
}
