/**
 * BotDetail — stats and controls for a single bot.
 */

import { useParams } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import {
  Card, CardContent, CardHeader, CardTitle,
} from '@/components/ui/card'
import {
  fetchBot, fetchBotStats, startBot, stopBot, restartBot,
} from '../api'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Empty } from '@/components/Empty'
import { ErrorState, failureDetail } from '@/components/ErrorState'
import { Notice } from '@/components/Notice'
import { isApiError } from '@/lib/api'
import { Play, StopCircle, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'

export function BotDetail() {
  const { botId } = useParams<{ botId: string }>()
  const id = Number(botId)

  const {
    data: bot,
    isLoading: botLoading,
    error: botError,
    refetch: refetchBot,
  } = useQuery({
    queryKey: ['telegram', 'bot', id],
    queryFn: () => fetchBot(id),
    enabled: !!botId,
  })

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['telegram', 'bot', id, 'stats'],
    queryFn: () => fetchBotStats(id),
    refetchInterval: 5_000,
    enabled: !!botId,
  })

  const startMutation = useMutation({
    mutationFn: () => startBot(id),
    onError: (err) => toast.error(failureDetail(err)),
  })

  const stopMutation = useMutation({
    mutationFn: () => stopBot(id),
    onError: (err) => toast.error(failureDetail(err)),
  })

  const restartMutation = useMutation({
    mutationFn: () => restartBot(id),
    onError: (err) => toast.error(failureDetail(err)),
  })

  if (botLoading || statsLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="flex flex-col items-center gap-2">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-muted-foreground">Loading bot details…</p>
        </div>
      </div>
    )
  }

  if (botError) {
    // A 404 is the one honest "Bot not found". A 401 / 403 / 5xx is the
    // shared classifier's job — never the not-found claim this panel used to
    // make for every failure, which lied to a signed-out or scope-less admin.
    if (isApiError(botError) && botError.status === 404) {
      return (
        <Empty
          title="Bot not found"
          hint="The API answered 404 for this bot id."
        />
      )
    }
    return <ErrorState error={botError} onRetry={() => void refetchBot()} />
  }

  if (!bot) {
    // No error and no data: the query never ran (this deep link carries no
    // bot id the router recognises — see docs/OPEN-ISSUES.md) or has not
    // answered. Say that, instead of claiming a specific bot is absent.
    return (
      <Notice tone="info" title="No bot loaded">
        {botId
          ? 'The bot query has not returned a bot for this id.'
          : 'This view reached the bot detail without a bot id — open a bot from the list.'}
      </Notice>
    )
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>{bot.name}</CardTitle>
          <div className="flex items-center gap-2 mt-2">
            <Badge variant={bot.status === 'running' ? 'default' : 'secondary'}>
              {bot.status}
            </Badge>
            <span className="text-xs text-muted-foreground">
              ID: {bot.id} · {Math.round(bot.uptime_seconds)}s uptime
            </span>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="p-3 bg-muted/50 rounded-lg">
              <p className="text-xs text-muted-foreground">Total Users</p>
              <p className="font-medium">{stats?.total_users ?? bot.stats_total_users}</p>
            </div>
            <div className="p-3 bg-muted/50 rounded-lg">
              <p className="text-xs text-muted-foreground">Total Messages</p>
              <p className="font-medium">{stats?.total_messages ?? bot.stats_total_messages}</p>
            </div>
            <div className="p-3 bg-muted/50 rounded-lg">
              <p className="text-xs text-muted-foreground">Messages (24h)</p>
              <p className="font-medium">{stats?.messages_24h ?? bot.stats_messages_24h}</p>
            </div>
            <div className="p-3 bg-muted/50 rounded-lg">
              <p className="text-xs text-muted-foreground">Errors (24h)</p>
              <p className="font-medium">{stats?.errors_24h ?? bot.stats_errors_24h}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-1">
          <Button
            onClick={() => startMutation.mutate()}
            disabled={startMutation.isPending || bot.status === 'running'}
          >
            <Play className="mr-2 h-4 w-4" /> Start
          </Button>
        </div>
        <div className="flex-1">
          <Button
            onClick={() => stopMutation.mutate()}
            disabled={stopMutation.isPending || bot.status !== 'running'}
            variant="destructive"
          >
            <StopCircle className="mr-2 h-4 w-4" /> Stop
          </Button>
        </div>
        <div className="flex-1">
          <Button
            onClick={() => restartMutation.mutate()}
            disabled={restartMutation.isPending}
            variant="outline"
          >
            <RefreshCw className="mr-2 h-4 w-4" /> Restart
          </Button>
        </div>
      </div>

      <div className="rounded-md border p-4 bg-muted/50">
        <h3 className="text-sm font-medium mb-3">Configuration</h3>
        <div className="text-xs text-muted-foreground space-y-1">
          <div><span className="font-medium">Webhook:</span> {bot.webhook_url || 'Not configured (polling)'}</div>
          <div><span className="font-medium">Webhook Path:</span> {bot.webhook_path}</div>
          <div><span className="font-medium">Webhook Port:</span> {bot.webhook_port}</div>
          <div><span className="font-medium">Rate Limit:</span> {bot.rate_limit_per_minute} / min</div>
          <div><span className="font-medium">Admin IDs:</span> {bot.admin_ids.join(', ') || 'None'}</div>
          <div><span className="font-medium">Superadmin IDs:</span> {bot.superadmin_ids.join(', ') || 'None'}</div>
        </div>
      </div>
    </div>
  )
}
