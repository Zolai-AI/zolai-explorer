import { useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Loader2, RotateCcw, Save, Send, Sparkles, Trash2, Zap } from 'lucide-react'
import { toast } from 'sonner'
import {
  postAssistantChat,
  VIBES,
  PROMPT_TEMPLATES,
  loadCustomPrompts,
  saveCustomPrompts,
  type AssistantMode,
  type VibeId,
  type PromptTemplate,
  type ChatExtras,
} from '../features/assistant/api'
import { ErrorState } from '../components/ErrorState'
import { PageHeader } from '../components/PageHeader'
import { ProviderModelSelect } from '../components/ProviderModelSelect'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card } from '../components/Card'
import { Field, FieldDescription, FieldLabel } from '../components/ui/field'
import { Input } from '../components/ui/input'
import { Textarea } from '../components/ui/textarea'
import { can, useRole } from '../lib/auth'
import type { ChatResponse, ProviderSelection } from '../lib/schemas'

type Exchange = {
  role: 'user' | 'assistant'
  text: string
  response?: ChatResponse
}

/**
 * Playground — a sandbox for prompt/vibe/generation tuning.
 *
 * Same public chat endpoint as the Assistant page, but every knob the API
 * accepts is exposed: vibe preset, custom system prompt, provider/model
 * override, temperature and max tokens. Templates (built-in + saved) make it
 * easy to compare styles side by side before committing them to the Assistant.
 */
export function Playground() {
  const role = useRole()
  const isAdmin = can(role, 'admin')
  const [mode, setMode] = useState<AssistantMode>('public')
  const activeMode: AssistantMode = isAdmin ? mode : 'public'

  const [vibe, setVibe] = useState<VibeId>('balanced')
  const [systemPrompt, setSystemPrompt] = useState('')
  const [temperature, setTemperature] = useState<number | ''>('')
  const [maxTokens, setMaxTokens] = useState<number | ''>('')
  const [selection, setSelection] = useState<ProviderSelection>({ provider: '', model: '' })
  const [input, setInput] = useState('')
  const [history, setHistory] = useState<Exchange[]>([])
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [templateName, setTemplateName] = useState('')
  const [customPrompts, setCustomPrompts] = useState<PromptTemplate[]>(() => loadCustomPrompts())
  const composerRef = useRef<HTMLTextAreaElement | null>(null)

  const extras = useMemo<ChatExtras>(
    () => ({
      vibe,
      systemPrompt: systemPrompt.trim() || undefined,
      temperature: typeof temperature === 'number' ? temperature : undefined,
      maxTokens: typeof maxTokens === 'number' ? maxTokens : undefined,
    }),
    [vibe, systemPrompt, temperature, maxTokens],
  )

  const requestPreview = useMemo(
    () =>
      JSON.stringify(
        {
          route: activeMode,
          ...(selection.provider ? { provider: selection.provider } : {}),
          ...(selection.model ? { model: selection.model } : {}),
          ...(vibe !== 'balanced' ? { vibe } : {}),
          ...(systemPrompt.trim() ? { system_prompt: `${systemPrompt.trim().slice(0, 80)}…` } : {}),
          ...(typeof temperature === 'number' ? { temperature } : {}),
          ...(typeof maxTokens === 'number' ? { max_tokens: maxTokens } : {}),
        },
        null,
        2,
      ),
    [activeMode, selection, vibe, systemPrompt, temperature, maxTokens],
  )

  const send = (text: string) => {
    const clean = text.trim()
    if (!clean || pending) return
    setPending(true)
    setError(null)
    postAssistantChat(
      activeMode === 'admin'
        ? { message: clean, mode: 'admin', selection, extras }
        : { message: clean, mode: 'public', selection, extras },
    )
      .then((response) => {
        setHistory((previous) => [
          ...previous,
          { role: 'user', text: clean },
          { role: 'assistant', text: response.answer, response },
        ])
        setInput('')
      })
      .catch((caught: unknown) => setError(caught))
      .finally(() => {
        setPending(false)
        composerRef.current?.focus()
      })
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      send(input)
    }
  }

  const applyTemplate = (t: PromptTemplate) => {
    setInput(t.prompt)
    if (t.systemPrompt !== undefined) setSystemPrompt(t.systemPrompt)
    if (t.vibe) setVibe(t.vibe)
    composerRef.current?.focus()
  }

  const saveTemplate = () => {
    const label = templateName.trim()
    if (!label) return
    const next: PromptTemplate[] = [
      {
        id: `custom-${Date.now()}`,
        label,
        description: 'Saved playground prompt',
        prompt: input,
        systemPrompt: systemPrompt.trim() || undefined,
        vibe,
      },
      ...customPrompts,
    ].slice(0, 20)
    setCustomPrompts(next)
    saveCustomPrompts(next)
    setTemplateName('')
    toast.success('Prompt template saved', { description: label })
  }

  const removeTemplate = (id: string) => {
    const next = customPrompts.filter((t) => t.id !== id)
    setCustomPrompts(next)
    saveCustomPrompts(next)
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        icon={<Zap className="size-4" aria-hidden />}
        title="Playground"
        description="Try prompts and generation settings against the live assistant."
        hint="A retrieval_only reply means no model ran. The panel names the provider only when the API reports one."
      />

      <div className="grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          <Card title="Settings" subtitle="Everything here ships with each request.">
            <div className="flex flex-col gap-4">
              {isAdmin && (
                <div className="flex items-center gap-2">
                  <Button type="button" variant={activeMode === 'public' ? 'default' : 'outline'} onClick={() => setMode('public')}>
                    Public
                  </Button>
                  <Button type="button" variant={activeMode === 'admin' ? 'default' : 'outline'} onClick={() => setMode('admin')}>
                    Admin
                  </Button>
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium">Vibe</span>
                <div className="flex flex-wrap gap-1">
                  {VIBES.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setVibe(v.id)}
                      aria-pressed={vibe === v.id}
                      aria-label={`${v.label} — ${v.description}`}

                      className={`rounded-full border px-2 py-0.5 text-[11px] transition-colors ${
                        vibe === v.id
                          ? 'border-primary/40 bg-primary/10 text-primary'
                          : 'border-border/60 text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>

              <Field>
                <FieldLabel htmlFor="playground-system-prompt">Custom system prompt</FieldLabel>
                <Textarea
                  id="playground-system-prompt"
                  value={systemPrompt}
                  onChange={(event) => setSystemPrompt(event.target.value.slice(0, 4000))}
                  placeholder="Extra instructions layered on top of the built-in prompt…"
                  className="min-h-24 text-sm"
                />
                <FieldDescription>{systemPrompt.length}/4000 characters.</FieldDescription>
              </Field>

              <div className="grid grid-cols-2 gap-2">
                <Field>
                  <FieldLabel htmlFor="playground-temperature">Temperature</FieldLabel>
                  <Input
                    id="playground-temperature"
                    type="number"
                    min={0}
                    max={2}
                    step={0.05}
                    value={temperature}
                    onChange={(event) =>
                      setTemperature(event.target.value === '' ? '' : Math.min(2, Math.max(0, Number(event.target.value))))
                    }
                    placeholder="server default"
                    className="h-10"
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="playground-max-tokens">Max tokens</FieldLabel>
                  <Input
                    id="playground-max-tokens"
                    type="number"
                    min={1}
                    max={8000}
                    step={1}
                    value={maxTokens}
                    onChange={(event) =>
                      setMaxTokens(event.target.value === '' ? '' : Math.min(8000, Math.max(1, Number(event.target.value))))
                    }
                    placeholder="server default"
                    className="h-10"
                  />
                </Field>
              </div>

              <ProviderModelSelect
                value={selection}
                onChange={setSelection}
                idPrefix="playground-target"
                disabled={pending}
              />

              <div className="rounded-md border border-border/60 bg-muted/20 p-2">
                <div className="text-[11px] font-medium">Request preview</div>
                <pre className="mt-1 font-mono text-[11px] whitespace-pre-wrap break-all text-muted-foreground">
                  {requestPreview}
                </pre>
              </div>
            </div>
          </Card>

          <Card title="Templates" subtitle="Built-in starting points plus your saved prompts.">
            <div className="flex flex-col gap-1.5">
              {[...PROMPT_TEMPLATES, ...customPrompts].map((t) => (
                <div key={t.id} className="flex items-center gap-1.5 rounded-md border border-border/60 px-2 py-1.5">
                  <button type="button" className="flex-1 text-left" onClick={() => applyTemplate(t)}>
                    <span className="text-xs font-medium">{t.label}</span>
                    <span className="ml-1.5 text-[11px] text-muted-foreground">{t.description}</span>
                  </button>
                  {t.id.startsWith('custom-') && (
                    <Button type="button" variant="ghost" size="xs" aria-label={`Delete ${t.label}`} onClick={() => removeTemplate(t.id)}>
                      <Trash2 className="size-3.5" />
                    </Button>
                  )}
                </div>
              ))}
              <div className="mt-1 flex flex-col gap-2 sm:flex-row sm:items-end">
                <Input
                  value={templateName}
                  onChange={(event) => setTemplateName(event.target.value)}
                  placeholder="Name this prompt…"
                  aria-label="Template name"
                  className="h-10 flex-1 text-xs"
                />
                <Button type="button" variant="outline" className="h-10 w-full sm:w-auto" onClick={saveTemplate} disabled={!templateName.trim() || !input.trim()}>
                  <Save className="size-3.5" aria-hidden />
                  Save
                </Button>
              </div>
            </div>
          </Card>
        </div>

        <Card
          title="Session"
          subtitle="Responses run against the same endpoint the Assistant uses."
          actions={
            history.length > 0 && (
              <Button type="button" size="sm" variant="ghost" className="max-lg:h-10" onClick={() => setHistory([])}>
                <RotateCcw className="size-3.5" aria-hidden />
                Clear
              </Button>
            )
          }
        >
          <div className="flex flex-col gap-4">
            {history.length === 0 && !pending && (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Sparkles className="size-4" aria-hidden />
                Pick a template (or write your own) and send — settings on the left apply to every run.
              </p>
            )}

            {history.map((exchange, index) =>
              exchange.role === 'user' ? (
                <div key={index} className="rounded-lg bg-primary/10 px-3 py-2 text-sm font-medium">
                  {exchange.text}
                </div>
              ) : (
                <div key={index} className="flex flex-col gap-2">
                  <div className="whitespace-pre-wrap text-sm">{exchange.text}</div>
                  {exchange.response && (
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                      {exchange.response.retrieval_only && <Badge variant="outline">retrieval only</Badge>}
                      {typeof exchange.response.latency_ms === 'number' && (
                        <span className="font-mono">{Math.round(exchange.response.latency_ms)} ms</span>
                      )}
                      {(exchange.response.citations?.length ?? 0) > 0 && (
                        <span>{exchange.response.citations!.length} citations</span>
                      )}
                    </div>
                  )}
                </div>
              ),
            )}

            {pending && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Running…
              </div>
            )}

            {error !== null && <ErrorState error={error} onRetry={() => send(input)} />}

            <div className="flex flex-col gap-2 border-t border-border/60 pt-3">
              <Textarea
                ref={composerRef}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={onKeyDown}
                placeholder="Test prompt… (Enter sends, Shift+Enter adds a line)"
                rows={3}
                className="min-h-20 resize-y"
                aria-label="Playground prompt"
              />
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-muted-foreground">
                  {vibe !== 'balanced' ? `vibe: ${vibe}` : 'vibe: balanced'}
                  {systemPrompt.trim() ? ' · custom prompt active' : ''}
                </span>
                <Button type="button" onClick={() => send(input)} disabled={!input.trim() || pending}>
                  <Send className="size-4" aria-hidden />
                  {pending ? 'Running…' : 'Run'}
                </Button>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}
