/**
 * TTS Studio — voice synthesis interface using Core API /api/v1/tts/*
 *
 * Synthesis is public: `POST /api/v1/tts/synthesize` resolves the friendly
 * voice name `zolai-default` to an MMS-TTS model for the chosen language, so
 * the studio works for an anonymous caller. The voice registry and the
 * generation log (`GET /api/v1/tts/voices`, `GET /api/v1/tts/generations`)
 * are member-gated — an anonymous caller 401s, and those tabs show a sign-in
 * notice instead of an error box or a silently empty list.
 */

import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import {
  Play, Pause, Download, Mic, Loader2, Settings, Speaker, ScrollText, Volume2,
} from 'lucide-react'
import { apiGet, isApiError } from '../lib/api'
import { documentedPath, endpointPath } from '../lib/endpoints'
import { pathOf, signInPath } from '../lib/routes'
import { formatCount } from '../lib/format'
import {
  peekCachedSpeak,
  resolveCachedSpeak,
  useTtsGenerations,
  useTtsVoice,
  useTtsVoices,
} from '../features/tts/api'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select'
import { Input } from '../components/ui/input'
import { Textarea } from '../components/ui/textarea'
import { Label } from '../components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '../components/ui/table'
import { Badge } from '../components/ui/badge'
import { toast } from 'sonner'
import { Alert, AlertDescription, AlertTitle } from '../components/ui/alert'
import { Empty } from '../components/Empty'
import { ErrorState } from '../components/ErrorState'
import { MetaList } from '../components/MetaList'
import { Notice } from '../components/Notice'
import { RawJson } from '../components/RawJson'
import { Skeleton } from '../components/Skeleton'
import { PageHeader } from '../components/PageHeader'

// ===== Types =====

interface TTSStatus {
  status: string
  engine: string
  available_voices: number
  gpu_available: boolean
  supported_languages: string[]
  supported_formats: string[]
}

interface AudioPlayerState {
  playing: boolean
  progress: number
  duration: number
  src: string | null
}

/**
 * The voice synthesis sends. The API resolves this friendly name to an
 * MMS-TTS model for the chosen language, so no voice list is needed on the
 * client and nothing is invented here — the registry itself is member-gated
 * and read-only on the Voices tab.
 */
const DEFAULT_VOICE = 'zolai-default'

const GENERATIONS_LIMIT_DEFAULT = 50

// ===== API Functions =====

async function fetchStatus(): Promise<TTSStatus> {
  const res = await apiGet<TTSStatus>(endpointPath('tts.health'))
  return res
}


// ===== Components =====

/**
 * The honest failure surface for the two member-gated registry reads.
 *
 * A 401 here is not an outage and not "no data": the registry router is
 * member-gated, so an anonymous caller is refused. That branch offers the way
 * in (sign in) instead of an error box or an empty list that would read as
 * "the registry is empty"; every other failure keeps the shared `ErrorState`,
 * which classifies 403 / timeout / network itself.
 */
function RegistryError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  if (isApiError(error) && error.needsKey) {
    return (
      <Notice
        tone="warning"
        title="Sign in to see the voice registry"
        action={
          <Button asChild size="sm">
            <Link to={signInPath(pathOf('tts'))}>Sign in…</Link>
          </Button>
        }
      >
        The voice registry and the generation log are Member-gated: an anonymous caller gets{' '}
        <code className="font-mono">401</code> from{' '}
        <code className="font-mono">{documentedPath('tts.voices.list')}</code> and{' '}
        <code className="font-mono">{documentedPath('tts.generations.list')}</code>. Synthesis
        itself stays public — the Synthesize tab works without signing in.
      </Notice>
    )
  }
  return <ErrorState error={error} onRetry={onRetry} compact />
}

function AudioPlayer({ src, fallbackSrc, onEnded, audioRef }: {
  src: string | null
  fallbackSrc?: string | null
  onEnded?: () => void
  audioRef?: React.RefObject<HTMLAudioElement | null>
}) {
  const [state, setState] = useState<AudioPlayerState>({
    playing: false,
    progress: 0,
    duration: 0,
    src: null,
  })
  const internalRef = useRef<HTMLAudioElement>(null)
  const ref = audioRef ?? internalRef

  useEffect(() => {
    if (!src) return
    setState(prev => ({ ...prev, src, playing: true, progress: 0 }))
    const el = ref.current
    if (!el) return
    el.src = src
    void el.play().catch(() => {
      // Autoplay may be blocked by the browser; the play button still works.
      setState(prev => ({ ...prev, playing: false }))
    })
  }, [src, ref])

  const togglePlay = () => {
    if (!ref.current) return
    if (state.playing) {
      ref.current.pause()
      setState(prev => ({ ...prev, playing: false }))
    } else {
      ref.current.currentTime = 0
      void ref.current.play().then(
        () => setState(prev => ({ ...prev, playing: true })),
        () => setState(prev => ({ ...prev, playing: false })),
      )
    }
  }

  const handleTimeUpdate = () => {
    if (!ref.current) return
    setState(prev => ({
      ...prev,
      progress: (ref.current!.currentTime / ref.current!.duration) * 100 || 0,
      duration: ref.current!.duration || 0,
    }))
  }

  const handleEnded = () => {
    setState(prev => ({ ...prev, playing: false, progress: 0 }))
    onEnded?.()
  }

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  if (!src) return null

  return (
    <div className="space-y-2">
      <audio
        ref={ref}
        src={src}
        onTimeUpdate={handleTimeUpdate}
        onPlay={() => setState(prev => ({ ...prev, playing: true }))}
        onPause={() => setState(prev => ({ ...prev, playing: false }))}
        onEnded={handleEnded}
        onLoadedMetadata={() => setState(prev => ({ ...prev, duration: ref.current?.duration || 0 }))}
        onError={() => {
          const el = ref.current
          if (el && fallbackSrc && el.getAttribute('src') !== fallbackSrc) {
            el.src = fallbackSrc
            void el.play().catch(() => {
              setState(prev => ({ ...prev, playing: false }))
            })
            return
          }
          setState(prev => ({ ...prev, playing: false }))
        }}
      />
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          className="max-lg:size-10"
          onClick={togglePlay}
          disabled={!src}
          aria-label={state.playing ? 'Pause' : 'Play'}
        >
          {state.playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
        </Button>
        <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-primary transition-all duration-100"
            style={{ width: `${state.progress}%` }}
          />
        </div>
        <span className="text-xs text-muted-foreground font-mono w-20 text-right">
          {formatTime(state.duration * (state.progress / 100))} / {formatTime(state.duration)}
        </span>
      </div>
    </div>
  )
}

function SynthesisTab({ online }: { online: boolean }) {
  const [text, setText] = useState('')
  const [language, setLanguage] = useState('ctd')
  const [speed, setSpeed] = useState(1.0)
  const [format, setFormat] = useState('wav')
  const [audioSrc, setAudioSrc] = useState<string | null>(null)
  const [blobSrc, setBlobSrc] = useState<string | null>(null)
  const [duration, setDuration] = useState<number | null>(null)
  const [lastError, setLastError] = useState<string | null>(null)
  const audioRef = useRef<HTMLAudioElement>(null)

  const speakInput = { text, voice: DEFAULT_VOICE, language, speed, format }

  const synthesizeMutation = useMutation({
    mutationFn: (bypassCache: boolean) => resolveCachedSpeak(speakInput, { bypassCache }),
    onSuccess: (data) => {
      setLastError(null)
      if (data.success && data.playableUrl) {
        setAudioSrc(data.playableUrl)
        setBlobSrc(data.blobUrl ?? null)
        setDuration(data.duration_seconds ?? null)
        if (data.fromCache) {
          toast('Stored clip', { description: 'Replaying the previously synthesized audio for these settings.' })
        } else {
          toast('Synthesis complete', {
            description: data.duration_seconds != null
              ? `Generated ${data.duration_seconds.toFixed(1)}s of audio`
              : 'The server returned a playable clip.',
          })
        }
      } else {
        setLastError(data.error ?? 'Synthesis returned no audio.')
        toast.error('Synthesis failed', { description: data.error ?? 'Unknown error' })
      }
    },
    onError: (error: Error) => {
      setLastError(error.message)
      toast.error('Synthesis failed', { description: error.message })
    },
  })

  useEffect(() => {
    setAudioSrc(null)
    setBlobSrc(null)
    setDuration(null)
    setLastError(null)
    // A new text/speed/format/language is a new cache key; drop the player, keep the store.
  }, [text, language, speed, format])

  const handleRetry = () => {
    setLastError(null)
    synthesizeMutation.mutate(true)
  }

  const handleSynthesize = () => {
    if (!text.trim()) {
      toast.error('Enter text', { description: 'Please enter text to synthesize' })
      return
    }
    const cached = peekCachedSpeak(speakInput)
    if (cached) {
      setLastError(null)
      setAudioSrc(cached.playableUrl)
      setBlobSrc(cached.blobUrl)
      setDuration(cached.durationSeconds)
      toast('Stored clip', { description: 'Replaying the previously synthesized audio for these settings.' })
      return
    }
    synthesizeMutation.mutate(false)
  }

  const handleRegenerate = () => {
    if (!text.trim()) {
      toast.error('Enter text', { description: 'Please enter text to synthesize' })
      return
    }
    setAudioSrc(null)
    synthesizeMutation.mutate(true)
  }

  return (
    <Card className="flex flex-col h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Mic className="h-5 w-5" />
          Synthesize Speech
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col space-y-4">
        <div className="space-y-2">
          <Label htmlFor="text">Text to synthesize</Label>
          <Textarea
            id="text"
            value={text}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setText(e.target.value)}
            placeholder="Enter text in Tedim Zolai..."
            rows={6}
            className="resize-y"
          />
          <p className="text-xs text-muted-foreground">{text.length}/5000 characters</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="form-field">
            <Label>Voice</Label>
            <p className="flex min-h-8 max-lg:min-h-10 items-center gap-2 text-sm">
              <code className="font-mono">{DEFAULT_VOICE}</code>
              <span className="text-xs text-muted-foreground">
                resolved by the API for the selected language
              </span>
            </p>
          </div>
          <div className="form-field">
            <Label htmlFor="language">Language</Label>
            <Select value={language} onValueChange={setLanguage} disabled={synthesizeMutation.isPending}>
              <SelectTrigger id="language" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ctd">Tedim Zolai / Zolai / Zomi (ctd)</SelectItem>
                <SelectItem value="en">English (en)</SelectItem>
                <SelectItem value="my">Myanmar (my)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="speed">Speed: {speed.toFixed(1)}x</Label>
          </div>
          <input
            id="speed"
            type="range"
            min={0.5}
            max={2}
            step={0.1}
            value={speed}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSpeed(Number(e.target.value))}
            disabled={synthesizeMutation.isPending}
            className="w-full h-2 bg-muted rounded-lg appearance-none accent-primary"
          />
        </div>

        <div className="form-field">
          <Label htmlFor="format">Output Format</Label>
          <Select value={format} onValueChange={setFormat} disabled={synthesizeMutation.isPending}>
            <SelectTrigger id="format" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="wav">WAV (uncompressed)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            onClick={handleSynthesize}
            disabled={synthesizeMutation.isPending || !text.trim() || !online}
            className="w-full"
            size="lg"
          >
            {synthesizeMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Synthesizing...
              </>
            ) : (
              <>
                <Mic className="mr-2 h-4 w-4" />
                Synthesize
              </>
            )}
          </Button>
          <Button
            onClick={handleRegenerate}
            disabled={synthesizeMutation.isPending || !text.trim() || !online}
            className="w-full sm:w-auto"
            size="lg"
            variant="outline"
          >
            Regenerate
          </Button>
        </div>

        {lastError && (
          <Alert variant="destructive" className="mt-3">
            <AlertTitle>Synthesis failed</AlertTitle>
            <AlertDescription>
              {lastError} Check the Status tab for the service state, or try again.
            </AlertDescription>
            <Button onClick={handleRetry} size="sm">
              Try again
            </Button>
          </Alert>
        )}

        {audioSrc && (
          <div className="space-y-2 border-t pt-4">
            <div className="flex items-center gap-2">
              <Speaker className="h-5 w-5 text-primary" />
              <span className="font-medium">Generated Audio</span>
              {duration && <span className="text-xs text-muted-foreground">{duration.toFixed(1)}s</span>}
            </div>
            <AudioPlayer src={audioSrc} fallbackSrc={blobSrc} audioRef={audioRef} />
            <div className="flex gap-2">
              <Button variant="outline" asChild>
                <a href={audioSrc} download={`tts-${DEFAULT_VOICE}.${format}`}>
                  <Download className="mr-2 h-4 w-4" />
                  Download
                </a>
              </Button>
              <Button variant="outline" onClick={() => setAudioSrc(null)}>
                Clear
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function VoicesTab() {
  const [selectedVoiceKey, setSelectedVoiceKey] = useState<string | null>(null)
  const voices = useTtsVoices()
  const voice = useTtsVoice(selectedVoiceKey ?? undefined)

  if (voices.isError) {
    return <RegistryError error={voices.error} onRetry={() => void voices.refetch()} />
  }

  const voiceList = voices.data?.voices ?? []

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Speaker className="h-5 w-5" />
            Available Voices
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Member-gated, read-only — active voices from the shared zolai-core registry{' '}
            <code className="font-mono">{documentedPath('tts.voices.list')}</code>. Voices are
            registered through zolai-tts, not created here.
          </p>
        </CardHeader>
        <CardContent>
          {voices.isPending ? (
            <div className="flex flex-col gap-3" role="status" aria-live="polite">
              <Skeleton className="h-12 w-48" />
              <Skeleton className="h-12 w-32" />
              <Skeleton className="h-12 w-24" />
            </div>
          ) : voiceList.length === 0 ? (
            <Empty
              title="No voices in the registry"
              hint="The TTS voice registry is empty on this deployment. Voices are registered through zolai-tts, not created here."
              icon={<Volume2 className="size-5" aria-hidden />}
            />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-32">Voice key</TableHead>
                    <TableHead className="w-24">Provider</TableHead>
                    <TableHead className="w-24">Provider voice id</TableHead>
                    <TableHead>Style default</TableHead>
                    <TableHead className="w-20">Active</TableHead>
                    <TableHead className="w-24">Legal status</TableHead>
                    <TableHead className="w-20">Publishable</TableHead>
                    <TableHead className="w-20">Select</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {voiceList.map((v) => (
                    <TableRow
                      key={v.voice_key}
                      onClick={() => setSelectedVoiceKey(v.voice_key)}
                      className="cursor-pointer hover:bg-muted/50"
                    >
                      <TableCell className="font-mono text-sm">{v.voice_key}</TableCell>
                      <TableCell className="font-mono text-xs">{v.provider}</TableCell>
                      <TableCell className="font-mono text-xs">{v.provider_voice_id}</TableCell>
                      <TableCell className="text-sm">{v.style_default ?? '—'}</TableCell>
                      <TableCell>
                        <Badge variant={v.is_active ? 'default' : 'secondary'}>
                          {v.is_active ? 'active' : 'inactive'}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs">{v.legal_status}</TableCell>
                      <TableCell>
                        <Badge variant={v.publishable ? 'default' : 'outline'}>
                          {v.publishable ? 'yes' : 'no'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={(e) => {
                            e.stopPropagation()
                            setSelectedVoiceKey(v.voice_key)
                          }}
                        >
                          Open
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {selectedVoiceKey !== null && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Speaker className="h-5 w-5" />
              Voice · <code className="font-mono">{selectedVoiceKey}</code>
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              <code className="font-mono">
                {documentedPath('tts.voices.get', { voice_key: selectedVoiceKey })}
              </code>
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            {voice.isPending ? (
              <Skeleton className="h-8 w-48" />
            ) : voice.isError ? (
              <ErrorState error={voice.error} compact />
            ) : voice.data ? (
              <MetaList
                items={[
                  { label: 'Voice key', value: <code className="font-mono">{voice.data.voice_key}</code> },
                  { label: 'Provider', value: <code className="font-mono">{voice.data.provider}</code> },
                  { label: 'Provider voice id', value: <code className="font-mono">{voice.data.provider_voice_id}</code> },
                  { label: 'Style default', value: voice.data.style_default },
                  { label: 'Active', value: voice.data.is_active ? 'yes' : 'no' },
                  { label: 'Legal status', value: <code className="font-mono">{voice.data.legal_status}</code> },
                  { label: 'Publishable', value: voice.data.publishable ? 'yes' : 'no' },
                  { label: 'Legal notes', value: voice.data.legal_notes },
                ]}
              />
            ) : null}
            <Button variant="outline" size="sm" onClick={() => setSelectedVoiceKey(null)}>
              Back to voice list
            </Button>
            <RawJson data={voice.data ?? null} label="raw voice payload" />
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function GenerationsTab() {
  const [limit, setLimit] = useState(GENERATIONS_LIMIT_DEFAULT)
  const generations = useTtsGenerations(undefined, limit)

  if (generations.isError) {
    return <RegistryError error={generations.error} onRetry={() => void generations.refetch()} />
  }

  const generationList = generations.data?.generations ?? []

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ScrollText className="h-5 w-5" />
          Generation Log
        </CardTitle>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <p className="text-sm text-muted-foreground">
            Member-gated, read-only —{' '}
            <code className="font-mono">{documentedPath('tts.generations.list')}</code> ·{' '}
            {formatCount(generations.data?.count ?? 0)} logged
          </p>
          <div className="form-field sm:w-28">
            <Label htmlFor="generations-limit">Limit</Label>
            <Input
              id="generations-limit"
              type="number"
              min={1}
              max={500}
              value={limit}
              onChange={(e) => {
                const n = Number.parseInt(e.target.value, 10)
                if (Number.isFinite(n) && n >= 1 && n <= 500) setLimit(n)
              }}
              className="w-full"
            />
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {generations.isPending ? (
          <div className="flex flex-col gap-3" role="status" aria-live="polite">
            <Skeleton className="h-12 w-48" />
            <Skeleton className="h-12 w-32" />
            <Skeleton className="h-12 w-24" />
          </div>
        ) : generationList.length === 0 ? (
          <Empty
            title="No generations logged"
            hint="The TTS generation log is empty on this deployment. Generations are written through zolai-tts batch synthesis."
            icon={<ScrollText className="size-5" aria-hidden />}
          />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">Id</TableHead>
                  <TableHead className="w-24">Batch id</TableHead>
                  <TableHead className="w-24">Voice id</TableHead>
                  <TableHead className="w-24">Model</TableHead>
                  <TableHead className="w-32">Input sha256</TableHead>
                  <TableHead className="w-24">Style</TableHead>
                  <TableHead>Manifest path</TableHead>
                  <TableHead className="w-28">Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {generationList.map((g) => (
                  <TableRow key={String(g.id)}>
                    <TableCell className="font-mono text-sm">{g.id}</TableCell>
                    <TableCell className="font-mono text-xs">{g.batch_id}</TableCell>
                    <TableCell className="font-mono text-xs">{g.voice_id}</TableCell>
                    <TableCell className="font-mono text-xs">{g.model}</TableCell>
                    <TableCell className="font-mono text-xs">{g.input_sha256}</TableCell>
                    <TableCell className="text-sm">{g.style}</TableCell>
                    <TableCell className="font-mono text-xs">{g.manifest_path ?? '—'}</TableCell>
                    <TableCell className="font-mono text-xs">{g.created_at}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        <RawJson data={generations.data ?? null} label="raw generations payload" />
      </CardContent>
    </Card>
  )
}

function StatusTab({ status }: { status: TTSStatus }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Settings className="h-5 w-5" />
          Service Status
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="p-4 bg-muted/50 rounded-lg">
            <p className="text-sm text-muted-foreground">Status</p>
            <p className="font-medium text-lg capitalize">{status.status}</p>
          </div>
          <div className="p-4 bg-muted/50 rounded-lg">
            <p className="text-sm text-muted-foreground">Engine</p>
            <p className="font-medium text-lg">{status.engine}</p>
          </div>
          <div className="p-4 bg-muted/50 rounded-lg">
            <p className="text-sm text-muted-foreground">Available Voices</p>
            <p className="font-medium text-lg">{status.available_voices}</p>
          </div>
          <div className="p-4 bg-muted/50 rounded-lg">
            <p className="text-sm text-muted-foreground">GPU Acceleration</p>
            <p className="font-medium text-lg">{status.gpu_available ? 'Enabled' : 'Disabled'}</p>
          </div>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">Supported Languages</p>
          <div className="flex flex-wrap gap-2 mt-2">
            {status.supported_languages.map((lang) => (
              <span key={lang} className="px-2 py-1 bg-primary/10 text-primary text-sm rounded">{lang}</span>
            ))}
          </div>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">Supported Formats</p>
          <div className="flex flex-wrap gap-2 mt-2">
            {status.supported_formats.map((fmt) => (
              <span key={fmt} className="px-2 py-1 bg-muted/50 text-sm rounded">{fmt}</span>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// ===== Main TTS Page =====

export function TTS() {
  const { data: statusData, isLoading: statusLoading } = useQuery({
    queryKey: ['tts', 'status'],
    queryFn: fetchStatus,
  })

  if (statusLoading) {
    return (
      <div className="space-y-4 p-6" role="status" aria-live="polite">
        <div className="h-8 w-48 animate-pulse bg-muted rounded" />
        <div className="h-24 w-full animate-pulse bg-muted rounded" />
        <div className="h-24 w-full animate-pulse bg-muted rounded" />
      </div>
    )
  }

  const status = statusData ?? { status: 'unknown', engine: 'unknown', available_voices: 0, gpu_available: false, supported_languages: [], supported_formats: [] }
  const online = status.status === 'ok'

  return (
    <div className="space-y-6">
      <PageHeader
        title="TTS Studio"
        icon={<Volume2 className="size-5" aria-hidden />}
        description="Text-to-speech for Tedim Zolai."
        hint="Synthesis is public. The voice registry and generation log need a signed-in credential; an anonymous caller sees a sign-in notice on those tabs, not an empty list."
        actions={
          <Badge variant={online ? 'default' : 'destructive'}>
            {online ? 'Online' : 'Offline'}
          </Badge>
        }
      />

      <Tabs defaultValue="synthesize" className="space-y-4">
        <TabsList className="h-auto max-lg:min-h-10">
          <TabsTrigger value="synthesize" className="max-lg:h-10">Synthesize</TabsTrigger>
          <TabsTrigger value="voices" className="max-lg:h-10">Voices</TabsTrigger>
          <TabsTrigger value="generations" className="max-lg:h-10">Generations</TabsTrigger>
          <TabsTrigger value="status" className="max-lg:h-10">Status</TabsTrigger>
        </TabsList>

        <TabsContent value="synthesize">
          <SynthesisTab online={online} />
        </TabsContent>

        <TabsContent value="voices">
          <VoicesTab />
        </TabsContent>

        <TabsContent value="generations">
          <GenerationsTab />
        </TabsContent>

        <TabsContent value="status">
          <StatusTab status={status} />
        </TabsContent>
      </Tabs>
    </div>
  )
}