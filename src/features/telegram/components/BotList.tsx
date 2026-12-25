/**
 * BotList — table of all Telegram bots with status, stats, and quick actions.
 */

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Table, TableBody, TableCell, TableHeader, TableRow,
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Notice } from '@/components/Notice'
import { ErrorState, failureDetail } from '@/components/ErrorState'
import {
  fetchBots, createBot, startBot, stopBot, restartBot, deleteBot,
} from '../api'
import { CreateBotSchema } from '../schemas'
import { isApiError } from '@/lib/api'
import { pathOf, signInPath } from '@/lib/routes'
import { Plus, RefreshCw, Play, StopCircle } from 'lucide-react'
import { toast } from 'sonner'

/** The Badge variants bot statuses may wear — real variants only, never
 *  hand-rolled palette classes cast through `as any`. */
const STATUS_BADGE_VARIANT: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  running: 'default',
  stopped: 'secondary',
  starting: 'outline',
  stopping: 'outline',
  paused: 'outline',
  error: 'destructive',
}

export function BotList() {
  const [isCreating, setIsCreating] = useState(false)
  const [newBotName, setNewBotName] = useState('')
  const [newBotToken, setNewBotToken] = useState('')
  const queryClient = useQueryClient()

  const { data: botsData, isLoading, error, refetch } = useQuery({
    queryKey: ['telegram', 'bots'],
    queryFn: fetchBots,
    refetchInterval: 10_000,
  })

  // Mutations are declared before any early return: a conditional hook after
  // an error branch would change the hook count on the very retry transition
  // this file offers, which React rejects.
  const startMutation = useMutation({
    mutationFn: ({ botId }: { botId: number }) => startBot(botId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['telegram', 'bots'] })
      toast.success('Bot started')
    },
    onError: (err) => toast.error(failureDetail(err)),
  })

  const stopMutation = useMutation({
    mutationFn: ({ botId }: { botId: number }) => stopBot(botId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['telegram', 'bots'] })
      toast.success('Bot stopped')
    },
    onError: (err) => toast.error(failureDetail(err)),
  })

  const restartMutation = useMutation({
    mutationFn: ({ botId }: { botId: number }) => restartBot(botId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['telegram', 'bots'] })
      toast.success('Bot restarted')
    },
    onError: (err) => toast.error(failureDetail(err)),
  })

  const deleteMutation = useMutation({
    mutationFn: ({ botId }: { botId: number }) => deleteBot(botId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['telegram', 'bots'] })
      toast.success('Bot deleted')
    },
    onError: (err) => toast.error(failureDetail(err)),
  })

  const createMutation = useMutation({
    mutationFn: (payload: { name: string; token: string }) => createBot(payload),
    onSuccess: () => {
      setIsCreating(false)
      setNewBotName('')
      setNewBotToken('')
      queryClient.invalidateQueries({ queryKey: ['telegram', 'bots'] })
      toast.success('Bot created')
    },
    onError: (err) => toast.error(failureDetail(err)),
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="flex flex-col items-center gap-2">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-muted-foreground">Loading bots…</p>
        </div>
      </div>
    )
  }

  if (error) {
    // 401 is a refused credential — the way back is sign-in, not a retry.
    // 403 is the live one on this surface: the /telegram router requires the
    // `telegram:read` / `telegram:write` scopes strictly, and admin /
    // superadmin *account* scopes do not carry them yet (tracked in
    // docs/OPEN-ISSUES.md) — say what is missing and name the workaround
    // instead of an opaque failure. Everything else is the shared classifier.
    if (isApiError(error) && error.needsKey) {
      return (
        <Notice
          tone="warning"
          title="Sign in to manage Telegram bots"
          action={
            <Button asChild size="sm">
              <Link to={signInPath(pathOf('telegram'))}>Sign in…</Link>
            </Button>
          }
        >
          The API refused this request with <code className="font-mono">401</code> — the bot
          list needs a credential the server recognises. Sign in with an admin account, or a
          key carrying the <code className="font-mono">telegram:read</code> scope.
        </Notice>
      )
    }
    if (isApiError(error) && error.status === 403) {
      return (
        <Notice tone="warning" title="This credential lacks the Telegram scope">
          The API answered <code className="font-mono">403</code>: the bot list needs the{' '}
          <code className="font-mono">telegram:read</code> scope, and admin / superadmin
          account scopes do not carry it yet — tracked in{' '}
          <code className="font-mono">docs/OPEN-ISSUES.md</code>. The working credential today
          is an API key minted with <code className="font-mono">telegram:read</code> (or{' '}
          <code className="font-mono">*</code>); retrying with the same credential cannot
          change the answer.
        </Notice>
      )
    }
    return <ErrorState error={error} onRetry={() => void refetch()} />
  }

  const botsList = botsData ?? []

  const statusBadge = (status: string) => (
    <Badge variant={STATUS_BADGE_VARIANT[status] ?? 'secondary'}>{status}</Badge>
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">Telegram Bots</h2>
          <p className="text-muted-foreground text-sm">
            Manage Telegram bots for Zolai language services. Create, start, stop, and monitor bots from here.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            onClick={() => setIsCreating(true)}
            disabled={isCreating}
            variant="outline"
          >
            <Plus className="mr-2 h-4 w-4" /> New Bot
          </Button>
          <Button
            onClick={() => void refetch()}
            variant="outline"
          >
            <RefreshCw className="mr-2 h-4 w-4" /> Refresh
          </Button>
        </div>
      </div>

      {isCreating && (
        <div className="rounded-md border p-4 bg-background">
          <h3 className="text-sm font-medium mb-3">Create New Bot</h3>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const parsed = CreateBotSchema.safeParse({
                name: newBotName,
                token: newBotToken,
              })
              if (!parsed.success) return
              createMutation.mutate(parsed.data)
            }}
          >
            <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="form-field">
                <Label htmlFor="telegram-bot-name">Bot Name</Label>
                <Input
                  id="telegram-bot-name"
                  type="text"
                  value={newBotName}
                  onChange={(e) => setNewBotName(e.target.value)}
                  placeholder="e.g. Zolai Language Bot"
                />
              </div>
              <div className="form-field">
                <Label htmlFor="telegram-bot-token">Bot Token</Label>
                <Input
                  id="telegram-bot-token"
                  type="text"
                  value={newBotToken}
                  onChange={(e) => setNewBotToken(e.target.value)}
                  placeholder="123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11"
                  autoComplete="off"
                  spellCheck={false}
                />
                <p className="text-xs text-muted-foreground">Get this from @BotFather on Telegram.</p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                onClick={() => setIsCreating(false)}
                variant="outline"
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isCreating || createMutation.isPending}>
                {createMutation.isPending ? 'Creating…' : 'Create Bot'}
              </Button>
            </div>
          </form>
        </div>
      )}

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHeaderCell>Name</TableHeaderCell>
              <th className="text-center">Status</th>
              <th className="text-right">Users</th>
              <th className="text-right">Messages</th>
              <th className="text-right">Uptime</th>
              <th className="text-right">Actions</th>
            </TableRow>
          </TableHeader>
          <TableBody>
            {botsList.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center p-4 text-muted-foreground">
                  No bots configured. Create your first bot to get started.
                </TableCell>
              </TableRow>
            ) : (
              botsList.map((bot) => (
                <TableRow key={bot.id}>
                  <TableCell className="font-medium">
                    {bot.name}
                  </TableCell>
                  <TableCell className="text-center">
                    {statusBadge(bot.status)}
                  </TableCell>
                  <TableCell className="text-right">
                    {bot.stats_total_users}
                  </TableCell>
                  <TableCell className="text-right">
                    {bot.stats_total_messages}
                  </TableCell>
                  <TableCell className="text-right text-sm">
                    {Math.round(bot.uptime_seconds)}s
                  </TableCell>
                  <TableCell className="text-right">
                    {bot.status === 'running' ? (
                      <Button
                        size="sm"
                        onClick={() => stopMutation.mutate({ botId: bot.id })}
                        disabled={stopMutation.isPending}
                        variant="destructive"
                      >
                        <StopCircle className="mr-2 h-3 w-3" /> Stop
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() => startMutation.mutate({ botId: bot.id })}
                        disabled={startMutation.isPending}
                      >
                        <Play className="mr-2 h-3 w-3" /> Start
                      </Button>
                    )}
                    <Button
                      size="sm"
                      onClick={() => restartMutation.mutate({ botId: bot.id })}
                      disabled={restartMutation.isPending}
                      variant="outline"
                    >
                      <RefreshCw className="mr-2 h-3 w-3" />
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => {
                        if (window.confirm('Delete this bot? This cannot be undone.')) {
                          deleteMutation.mutate({ botId: bot.id })
                        }
                      }}
                      variant="outline"
                    >
                      <span className="text-[10px]">Del</span>
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

function TableHeaderCell({ children }: { children: React.ReactNode }) {
  return <th>{children}</th>
}
