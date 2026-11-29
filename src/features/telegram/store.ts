/**
 * Zustand store for Telegram bot state.
 *
 * Keeps the bots list, selected bot, and refetch triggers in one place so
 * the BotList and BotDetail panels stay consistent without prop drilling.
 */

import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { Bot, BotListItem } from './api'

interface TelegramStore {
  bots: BotListItem[]
  selectedBot: Bot | null
  isLoading: boolean
  error: string | null
  setBots: (bots: BotListItem[]) => void
  setSelectedBot: (bot: Bot | null) => void
  setLoading: (loading: boolean) => void
  setError: (error: string | null) => void
  updateBotStatus: (botId: number, status: string) => void
  refreshTrigger: number
  triggerRefresh: () => void
}

export const useTelegramStore = create<TelegramStore>()(
  persist(
    (set, get) => ({
      bots: [],
      selectedBot: null,
      isLoading: false,
      error: null,
      refreshTrigger: 0,

      setBots: (bots) => set({ bots }),
      setSelectedBot: (bot) => set({ selectedBot: bot }),
      setLoading: (loading) => set({ isLoading: loading }),
      setError: (error) => set({ error }),

      updateBotStatus: (botId, status) =>
        set((state) => ({
          bots: state.bots.map((b) =>
            b.id === botId ? { ...b, status } : b
          ),
        })),

      triggerRefresh: () => set((state) => ({ refreshTrigger: state.refreshTrigger + 1 })),
    }),
    {
      name: 'zolai-telegram-store',
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({}), // Don't persist runtime state
    }
  )
)
