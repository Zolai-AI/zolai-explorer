/**
 * Telegram Bot Management page — admin panel for bot lifecycle and stats.
 */

import { BotList } from '@/features/telegram/components/BotList'
import { BotDetail } from '@/features/telegram/components/BotDetail'
import { useParams } from 'react-router-dom'
import { Bot } from 'lucide-react'
import { PageHeader } from '../components/PageHeader'

export function Telegram() {
  const { botId } = useParams<{ botId: string }>()
  const parsedBotId = Number(botId)
  const showDetail = /^\d+$/u.test(botId ?? '') && Number.isSafeInteger(parsedBotId) && parsedBotId > 0

  return (
    <div className="space-y-4">
      <PageHeader
        title="Telegram bots"
        icon={<Bot className="size-5" aria-hidden />}
        description="Manage bots connected to Zolai services."
        hint="Scoped to your server role. Bot tokens are write-only — this screen never echoes a pasted secret back."
      />

      {showDetail ? (
        <BotDetail />
      ) : (
        <BotList />
      )}
    </div>
  )
}
