/**
 * Endpoint bindings for the assistant chat.
 *
 * Two routes, one transport: `postAssistantChat` picks
 * `POST /assistant/chat` (public — works with **no key**, `rbac.PUBLIC_ROUTES`)
 * or `POST /admin/assistant/chat` (strict admin role + `agent:run` scope) from
 * the caller's mode. Chat is a mutation: it runs on demand, never on mount.
 */

import { useMutation } from '@tanstack/react-query'
import { apiPost, LONG_RUNNING_TIMEOUT_MS } from '../../lib/api'
import { endpointPath } from '../../lib/endpoints'
import {
  ChatResponseSchema,
  parseOrThrow,
  type ChatResponse,
  type ProviderSelection,
} from '../../lib/schemas'

/** Public mode is anonymous-safe; admin mode needs an admin key. */
export type AssistantMode = 'public' | 'admin'

/** Provider-backed chat can consume the server's 60s budget. */
export const ASSISTANT_TIMEOUT_MS = LONG_RUNNING_TIMEOUT_MS

export function assistantChatPath(mode: AssistantMode): string {
  return endpointPath(mode === 'admin' ? 'assistant.chat.admin' : 'assistant.chat.public')
}

export interface AdminAssistantCredentials {
  apiKey?: string
  userProvider?: string
}

/**
 * Body builder — `provider` / `model` are an **optional** per-request override
 * (Phase B): absent when nothing was chosen, so the server keeps its own
 * default resolution, and echoed back by the server as `requested_provider` /
 * `requested_model`.
 *
 * The client never names a vendor itself: `user_provider` must not be sent by
 * the client — the target is always the catalog selection above, and a key for
 * one vendor is meaningless against another row's `base_url`.
 */
export function publicAssistantChatBody(
  message: string,
  selection?: ProviderSelection,
  extras?: ChatExtras,
): Record<string, unknown> {
  const body: Record<string, unknown> = { message }
  if (selection?.provider) body.provider = selection.provider
  if (selection?.model) body.model = selection.model
  if (extras?.systemPrompt?.trim()) body.system_prompt = extras.systemPrompt.trim()
  if (extras?.vibe && extras.vibe !== 'balanced') body.vibe = extras.vibe
  if (typeof extras?.temperature === 'number') body.temperature = extras.temperature
  if (typeof extras?.maxTokens === 'number') body.max_tokens = extras.maxTokens
  return body
}

/** Admin Core contract: optional BYOK fields apply to this request only. */
export function adminAssistantChatBody(
  message: string,
  selection?: ProviderSelection,
  extras?: ChatExtras,
  credentials?: AdminAssistantCredentials,
): Record<string, unknown> {
  const body = publicAssistantChatBody(message, selection, extras)
  if (credentials?.apiKey?.trim()) body.api_key = credentials.apiKey.trim()
  if (credentials?.userProvider?.trim()) body.user_provider = credentials.userProvider.trim()
  return body
}

export type AssistantChatRequest =
  | {
      message: string
      mode?: 'public'
      selection?: ProviderSelection
      extras?: ChatExtras
    }
  | {
      message: string
      mode: 'admin'
      selection?: ProviderSelection
      extras?: ChatExtras
      credentials?: AdminAssistantCredentials
    }

export async function postAssistantChat(request: AssistantChatRequest): Promise<ChatResponse> {
  const mode = request.mode ?? 'public'
  const body = request.mode === 'admin'
    ? adminAssistantChatBody(request.message, request.selection, request.extras, request.credentials)
    : publicAssistantChatBody(request.message, request.selection, request.extras)
  return parseOrThrow(
    ChatResponseSchema,
    await apiPost<unknown>(
      assistantChatPath(mode),
      body,
      { timeoutMs: ASSISTANT_TIMEOUT_MS },
    ),
    'assistant chat',
  )
}

export function useAssistantChat() {
  return useMutation({
    mutationFn: (request: AssistantChatRequest): Promise<ChatResponse> => postAssistantChat(request),
  })
}

/** Response style/tone presets layered on top of the server's built-in prompt. */
export type VibeId =
  | 'balanced'
  | 'teacher'
  | 'concise'
  | 'detailed'
  | 'formal'
  | 'casual'
  | 'scholar'
  | 'creative'

export interface VibePreset {
  id: VibeId
  label: string
  description: string
}

export const VIBES: readonly VibePreset[] = [
  { id: 'balanced', label: 'Balanced', description: 'Clear and neutral' },
  { id: 'teacher', label: 'Teacher', description: 'Step-by-step and encouraging' },
  { id: 'concise', label: 'Concise', description: 'Short and direct' },
  { id: 'detailed', label: 'Detailed', description: 'Thorough with context' },
  { id: 'formal', label: 'Formal', description: 'Professional tone' },
  { id: 'casual', label: 'Casual', description: 'Friendly and relaxed' },
  { id: 'scholar', label: 'Scholar', description: 'Precise and evidence-focused' },
  { id: 'creative', label: 'Creative', description: 'Engaging while accurate' },
] as const

/** Optional per-request customization: tone preset, extra instructions, generation knobs. */
export interface ChatExtras {
  vibe?: VibeId
  systemPrompt?: string
  temperature?: number
  maxTokens?: number
}

export interface PromptTemplate {
  id: string
  label: string
  description: string
  prompt: string
  systemPrompt?: string
  vibe?: VibeId
}

export const PROMPT_TEMPLATES: readonly PromptTemplate[] = [
  { id: 'translate-en', label: 'Translate to English', description: 'Zolai sentence → natural English', vibe: 'balanced', prompt: 'Hong kici nangawn huai mah hiam?' },
  { id: 'translate-zolai', label: 'Translate to Zolai', description: 'English → Tedim Zolai', vibe: 'formal', systemPrompt: 'Translate naturally into Tedim Zolai (ZVS 2018 orthography). Preserve meaning and tone.', prompt: 'Where are you going tomorrow?' },
  { id: 'explain-word', label: 'Explain a word', description: 'Meaning, usage, examples', vibe: 'teacher', prompt: 'What does "lungdam" mean?' },
  { id: 'grammar-check', label: 'Grammar check', description: 'Check and improve a sentence', vibe: 'detailed', prompt: 'Check this sentence: Ka pai nuam hi.' },
  { id: 'verse-study', label: 'Verse study', description: 'Grounded passage explanation', vibe: 'scholar', prompt: 'Explain John 3:16 with its context.' },
  { id: 'chat-tutor', label: 'Language tutor', description: 'Practice with a friendly tutor', vibe: 'teacher', systemPrompt: 'Act as a friendly Zolai language tutor. Give gentle corrections and examples.', prompt: 'Help me practice introducing myself in Zolai.' },
] as const

const CUSTOM_PROMPTS_KEY = 'zolai-explorer-custom-prompts-v1'

export function loadCustomPrompts(): PromptTemplate[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(CUSTOM_PROMPTS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (p): p is PromptTemplate =>
        !!p && typeof p === 'object' && typeof (p as PromptTemplate).id === 'string' && typeof (p as PromptTemplate).label === 'string',
    )
  } catch {
    return []
  }
}

export function saveCustomPrompts(prompts: PromptTemplate[]): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(CUSTOM_PROMPTS_KEY, JSON.stringify(prompts))
}
