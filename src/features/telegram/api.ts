/**
 * Telegram Bot Management API client.
 *
 * Talks to the Zolai Core API at `/api/v1/telegram/*`.
 * All endpoints require an admin key except the health probe.
 */

import { apiGet, apiPost, apiPatch, apiDelete, API_BASE } from '../../lib/api'

export const TELEGRAM_API_BASE = `${API_BASE}/telegram`

/** List all configured bots. */
export async function fetchBots() {
  return apiGet<Bot[]>(`${TELEGRAM_API_BASE}/bots`)
}

/** Get a single bot by ID. */
export async function fetchBot(botId: number) {
  return apiGet<BotDetail>(`${TELEGRAM_API_BASE}/bots/${botId}`)
}

/** Create a new bot. */
export async function createBot(payload: CreateBotPayload) {
  return apiPost<BotResponse>(`${TELEGRAM_API_BASE}/bots`, payload)
}

/** Update a bot. */
export async function updateBot(botId: number, payload: UpdateBotPayload) {
  return apiPatch<BotResponse>(`${TELEGRAM_API_BASE}/bots/${botId}`, payload)
}

/** Delete a bot. */
export async function deleteBot(botId: number) {
  return apiDelete<{ ok: boolean; message: string }>(`${TELEGRAM_API_BASE}/bots/${botId}`)
}

/** Start a bot. */
export async function startBot(botId: number) {
  return apiPost<BotActionResponse>(`${TELEGRAM_API_BASE}/bots/${botId}/start`, {})
}

/** Stop a bot. */
export async function stopBot(botId: number) {
  return apiPost<BotActionResponse>(`${TELEGRAM_API_BASE}/bots/${botId}/stop`, {})
}

/** Restart a bot. */
export async function restartBot(botId: number) {
  return apiPost<BotActionResponse>(`${TELEGRAM_API_BASE}/bots/${botId}/restart`, {})
}

/** Get bot statistics. */
export async function fetchBotStats(botId: number) {
  return apiGet<BotStatsResponse>(`${TELEGRAM_API_BASE}/bots/${botId}/stats`)
}

/** List users who interacted with a bot. */
export async function fetchBotUsers(botId: number) {
  return apiGet<BotUser[]>(`${TELEGRAM_API_BASE}/bots/${botId}/users`)
}

/** Telegram health probe (no auth required). */
export async function fetchTelegramHealth() {
  return apiGet<TelegramHealth>(`${API_BASE}/telegram/health`, { absolute: true })
}

// ---------------------------------------------------------------------------
// Types (mirror the server schemas)
// ---------------------------------------------------------------------------

export interface Bot {
  id: number
  name: string
  webhook_url: string | null
  webhook_port: number
  webhook_path: string
  enable_webhook: boolean
  rate_limit_per_minute: number
  status: string
  admin_ids: number[]
  superadmin_ids: number[]
  allowed_groups: number[]
  stats_total_users: number
  stats_active_24h: number
  stats_total_messages: number
  stats_messages_24h: number
  stats_errors_24h: number
  uptime_seconds: number
  created_at: string
  updated_at: string
}

export interface BotDetail extends Bot {
  // Same as Bot for now; server returns BotResponse shape
}

export interface BotResponse extends Bot {}

export interface BotListItem {
  id: number
  name: string
  status: string
  stats_total_users: number
  stats_total_messages: number
  uptime_seconds: number
  updated_at: string
}

export interface CreateBotPayload {
  name: string
  token: string
  webhook_url?: string
  webhook_port?: number
  webhook_path?: string
  enable_webhook?: boolean
  rate_limit_per_minute?: number
  admin_ids?: number[]
  superadmin_ids?: number[]
  allowed_groups?: number[]
}

export interface UpdateBotPayload {
  name?: string
  token?: string
  webhook_url?: string
  webhook_port?: number
  webhook_path?: string
  enable_webhook?: boolean
  rate_limit_per_minute?: number
  admin_ids?: number[]
  superadmin_ids?: number[]
  allowed_groups?: number[]
}

export interface BotActionResponse {
  ok: boolean
  message: string
  status: string
}

export interface BotStatsResponse {
  status: string
  uptime_seconds: number
  total_users: number
  active_users_24h: number
  total_messages: number
  messages_24h: number
  errors_24h: number
}

export interface BotUser {
  telegram_id: number
  username: string | null
  first_name: string | null
  last_name: string | null
  language_code: string | null
  role: string
  is_blocked: boolean
  message_count: number
}

export interface TelegramHealth {
  ok: boolean
  service: string
  bots_running: number
  bots_total: number
}
