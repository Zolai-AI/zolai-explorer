/**
 * Zod schemas for Telegram bot forms.
 * Mirrors the server-side pydantic schemas for validation before submission.
 */

import { z } from 'zod'

export const CreateBotSchema = z.object({
  name: z.string().min(1, 'Name is required').max(200, 'Name too long'),
  token: z.string().min(1, 'Bot token is required'),
  webhook_url: z.string().url('Invalid webhook URL').optional().or(z.literal('')),
  webhook_port: z.coerce.number().int().min(1).max(65535).default(8443),
  webhook_path: z.string().default('/webhook/telegram'),
  enable_webhook: z.boolean().default(false),
  rate_limit_per_minute: z.coerce.number().int().min(1).max(1000).default(30),
  admin_ids: z.array(z.coerce.number()).default([]),
  superadmin_ids: z.array(z.coerce.number()).default([]),
  allowed_groups: z.array(z.coerce.number()).default([]),
})

export type CreateBotInput = z.infer<typeof CreateBotSchema>

export const UpdateBotSchema = CreateBotSchema.partial()

export type UpdateBotInput = z.infer<typeof UpdateBotSchema>

export const BotStatusSchema = z.enum([
  'starting', 'running', 'paused', 'stopping', 'stopped', 'error',
])

export type BotStatus = z.infer<typeof BotStatusSchema>

export const BotRoleSchema = z.enum([
  'user', 'moderator', 'admin', 'superadmin',
])

export type BotRole = z.infer<typeof BotRoleSchema>
