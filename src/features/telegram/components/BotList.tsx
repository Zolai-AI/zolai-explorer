/**
 * BotList — table of all Telegram bots with status, stats, and quick actions.
 */

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  fetchBots, createBot, startBot, stopBot, restartBot, deleteBot,
  type BotListItem, type CreateBotInput,
} from '../api'
import { useTelegramStore } from '../store'
import { CreateBotSchema } from '../schemas'
import { Plus, Bot, RefreshCw, Play, StopCircle, Refresh } from 'lucide-react'
import { toast } from '@/components/ui/sonner'

export function BotList() {
  const [isCreating, setIsCreating] = useState(false)
  const [newBotName, setNewBotName] = useState('')
  const [newBotToken, setNewBotToken] = useState('')
  const queryClient = useQueryClient()
  const { bots, setBots, triggerRefresh, refreshTrigger } = useTelegramStore()

  const { data: botsData, isLoading, error } = useQuery({
    queryKey: ['telegram', 'bots', refreshTrigger],
    queryFn: fetchBots,
    refetchInterval: 10_000,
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
    return (
      <div className="p-4 text-center text-destructive">
        <p>Failed to load bots: {error}</p>
        <Button onClick={() => triggerRefresh()}>Retry</Button>
      </div>
    )
  }

  const botsList = botsData ?? bots

  const startMutation = useMutation({
    mutationFn: ({ botId }: { botId: number }) => startBot(botId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['telegram', 'bots'] })
      triggerRefresh()
      toast.success('Bot started')
    },
    onError: (err: any) => toast.error(err.message || 'Failed to start bot'),
  })

  const stopMutation = useMutation({
    mutationFn: ({ botId }: { botId: number }) => stopBot(botId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['telegram', 'bots'] })
      triggerRefresh()
      toast.success('Bot stopped')
    },
    onError: (err: any) => toast.error(err.message || 'Failed to stop bot'),
  })

  const restartMutation = useMutation({
    mutationFn: ({ botId }: { botId: number }) => restartBot(botId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['telegram', 'bots'] })
      triggerRefresh()
      toast.success('Bot restarted')
    },
    onError: (err: any) => toast.error(err.message || 'Failed to restart bot'),
  })

  const deleteMutation = useMutation({
    mutationFn: ({ botId }: { botId: number }) => deleteBot(botId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['telegram', 'bots'] })
      triggerRefresh()
      toast.success('Bot deleted')
    },
    onError: (err: any) => toast.error(err.message || 'Failed to delete bot'),
  })

  const createMutation = useMutation({
    mutationFn: (payload: CreateBotInput) => createBot(payload),
    onSuccess: () => {
      setIsCreating(false)
      setNewBotName('')
      setNewBotToken('')
      queryClient.invalidateQueries({ queryKey: ['telegram', 'bots'] })
      triggerRefresh()
      toast.success('Bot created')
    },
    onError: (err: any) => toast.error(err.message || 'Failed to create bot'),
  })

  const statusBadge = (status: string) => {
    const variants: Record<string, string> = {
      running: 'bg-green-100 text-green-800',
      stopped: 'bg-slate-100 text-slate-800',
      starting: 'bg-yellow-100 text-yellow-800',
      stopping: 'bg-yellow-100 text-yellow-800',
      paused: 'bg-blue-100 text-blue-800',
      error: 'bg-red-100 text-red-800',
    }
    return <Badge variant={variants[status] || 'secondary'}>{status}</Badge>
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">Telegram Bots</h2>
          <p className="text-muted-foreground text-sm">
            Manage Telegram bots for Zolai language services. Create, start, stop, and monitor bots from here.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            onClick={() => setIsCreating(true)}
            disabled={isCreating}
            variant="outline"
          >
            <Plus className="mr-2 h-4 w-4" /> New Bot
          </Button>
          <Button
            onClick={() => triggerRefresh()}
            variant="outline"
            size="sm"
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-sm font-medium mb-1">Bot Name</label>
                <input
                  type="text"
                  value={newBotName}
                  onChange={(e) => setNewBotName(e.target.value)}
                  placeholder="e.g. Zolai Language Bot"
                  className="input w-full"
                />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-sm font-medium mb-1">Bot Token</label>
                <input
                  type="text"
                  value={newBotToken}
                  onChange={(e) => setNewBotToken(e.target.value)}
                  placeholder="123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11"
                  className="input w-full"
                  title="Get from @BotFather on Telegram"
                />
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
              <TableHeaderCell className="text-center">Status</TableHeaderCell>
              <TableHeaderCell className="text-right">Users</TableHeaderCell>
              <TableHeaderCell className="text-right">Messages</TableHeaderCell>
              <TableHeaderCell className="text-right">Uptime</TableHeaderCell>
              <TableHeaderCell className="text-right">Actions</TableHeaderCell>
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
                      <Refresh className="mr-2 h-3 w-3" />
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
