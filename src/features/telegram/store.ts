/**
 * Telegram bot state store.
 *
 * Keeps the bots list, selected bot, and refetch triggers in one place so
 * the BotList and BotDetail panels stay consistent without prop drilling.
 */

export interface TelegramStore {
  bots: any[]
  selectedBot: any | null
  isLoading: boolean
  error: string | null
  refreshTrigger: number
}

let state: TelegramStore = {
  bots: [],
  selectedBot: null,
  isLoading: false,
  error: null,
  refreshTrigger: 0,
}

const listeners: Set<() => void> = new Set()

function setState(partial: Partial<TelegramStore>) {
  state = { ...state, ...partial }
  listeners.forEach((fn) => fn())
}

export function useTelegramStore() {
  return {
    bots: state.bots,
    selectedBot: state.selectedBot,
    isLoading: state.isLoading,
    error: state.error,
    refreshTrigger: state.refreshTrigger,
    setBots: (bots: any[]) => setState({ bots }),
    setSelectedBot: (bot: any | null) => setState({ selectedBot: bot }),
    setLoading: (loading: boolean) => setState({ isLoading: loading }),
    setError: (error: string | null) => setState({ error }),
    updateBotStatus: (botId: number, status: string) =>
      setState({
        bots: state.bots.map((b: any) =>
          b.id === botId ? { ...b, status } : b
        ),
      }),
    triggerRefresh: () => setState({ refreshTrigger: state.refreshTrigger + 1 }),
    subscribe: (fn: () => void) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
  }
}
