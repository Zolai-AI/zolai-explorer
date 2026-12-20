/**
 * TTS Studio — Voice synthesis interface using Core API /api/v1/tts/*
 */

import { useEffect, useRef, useState } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { Play, Pause, Download, Mic, Loader2, Settings, Speaker } from 'lucide-react'
import { apiGet, isApiError, API_ORIGIN } from '../lib/api'
import { endpointPath } from '../lib/endpoints'
import {
  synthesizeSpeech,
  useTtsVoices,
  type SynthesisRequest,
} from '../features/tts/api'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select'
import { Textarea } from '../components/ui/textarea'
import { Label } from '../components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs'
import { toast } from 'sonner'
import { Alert, AlertDescription, AlertTitle } from '../components/ui/alert'

// ===== Types =====

interface Voice {
  id: string
  name: string
  language: string
  gender?: string
  description?: string
  sample_url?: string
  is_default: boolean
}

/**
 * Studio voice list. The synthesis endpoint resolves a friendly name
 * ("zolai-default") to the MMS-TTS model for the chosen language, so this
 * list stays correct even if the member-gated registry returns a different
 * shape. Each entry maps to a real MMS-TTS model id.
 */
const FALLBACK_VOICES: Voice[] = [
  { id: 'facebook/mms-tts-ctd', name: 'Zolai (Tedim) — ctd', language: 'ctd', is_default: true },
  { id: 'facebook/mms-tts-eng', name: 'English — en', language: 'en', is_default: false },
  { id: 'facebook/mms-tts-mya', name: 'Myanmar — my', language: 'my', is_default: false },
]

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

// ===== API Functions =====

async function fetchStatus(): Promise<TTSStatus> {
  const res = await apiGet<TTSStatus>(endpointPath('tts.health'))
  return res
}

// ===== Components =====

function VoiceSelector({ voices, selectedVoice, onChange, disabled }: {
  voices: Voice[]
  selectedVoice: string
  onChange: (voice: string) => void
  disabled: boolean
}) {
  return (
    <Select value={selectedVoice} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger className="w-full">
        <SelectValue placeholder="Select voice" />
      </SelectTrigger>
      <SelectContent>
        {voices.map((voice) => (
          <SelectItem key={voice.id} value={voice.id}>
            <div className="flex flex-col space-y-1">
              <span className="font-medium">{voice.name}</span>
              <span className="text-xs text-muted-foreground">
                {voice.language} • {voice.gender ?? 'neutral'} {voice.is_default && '• Default'}
              </span>
              {voice.description && (
                <span className="text-xs text-muted-foreground">{voice.description}</span>
              )}
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function AudioPlayer({ src, onEnded, audioRef }: {
  src: string | null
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
    if (!src || !ref.current) return
    setState(prev => ({ ...prev, src, playing: true, progress: 0 }))
    ref.current.play().catch(() => {
      // Autoplay may be blocked by the browser; the play button still works.
      setState(prev => ({ ...prev, playing: false }))
    })
  }, [src])

  const togglePlay = () => {
    if (!ref.current) return
    if (state.playing) {
      ref.current.pause()
      setState(prev => ({ ...prev, playing: false }))
    } else {
      ref.current.play()
      setState(prev => ({ ...prev, playing: true }))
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

  if (!state.src) return null

  return (
    <div className="space-y-2">
      <audio
        ref={ref}
        src={state.src}
        crossOrigin="anonymous"
        onTimeUpdate={handleTimeUpdate}
        onEnded={handleEnded}
        onLoadedMetadata={() => setState(prev => ({ ...prev, duration: ref.current?.duration || 0 }))}
        onError={() => {
          setState(prev => ({ ...prev, playing: false }))
        }}
      />
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={togglePlay} disabled={!state.src}>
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

function SynthesisTab({ voices, defaultVoice, online }: { voices: Voice[]; defaultVoice: string; online: boolean }) {
  
  const [text, setText] = useState('')
  const [voice, setVoice] = useState(defaultVoice)
  const [language, setLanguage] = useState('ctd')
  const [speed, setSpeed] = useState(1.0)
  const [format, setFormat] = useState('wav')
  const [audioSrc, setAudioSrc] = useState<string | null>(null)
  const [duration, setDuration] = useState<number | null>(null)
  const [lastError, setLastError] = useState<string | null>(null)
  const audioRef = useRef<HTMLAudioElement>(null)

  const synthesizeMutation = useMutation({
    mutationFn: (req: SynthesisRequest) => synthesizeSpeech(req),
    onSuccess: (data) => {
      setLastError(null)
      if (data.success && data.audio_url) {
        // The backend returns a path like /api/v1/tts/audio/....wav. Studio runs
        // on a different origin than the API, so absolutify it against the API
        // origin (which serves WAV and allows this origin via CORS).
        const audioSrc = API_ORIGIN ? `${API_ORIGIN}${data.audio_url}` : data.audio_url
        setAudioSrc(audioSrc)
        setDuration(data.duration_seconds ?? null)
        toast('Synthesis complete', { description: `Generated ${data.duration_seconds?.toFixed(1)}s of audio` })
      } else {
        setLastError(data.error ?? 'Synthesis returned no audio.')
        toast.error('Synthesis failed', { description: data.error ?? 'Unknown error' })
      }
    },
    onError: (error: Error) => {
      // Synthesis runs on CPU and can outlast the request window; say so
      // plainly instead of pointing at credentials (the endpoint is public).
      const timedOut = isApiError(error) && error.kind === 'timeout'
      setLastError(
        timedOut
          ? 'Synthesis did not finish in time (85s window). Long text takes minutes on CPU — try a shorter passage, or retry once to warm the model.'
          : error.message,
      )
      toast.error('Synthesis failed', { description: error.message })
    },
  })

  const handleRetry = () => {
    setLastError(null)
    synthesizeMutation.mutate({ text, voice, language, speed, format })
  }

  const handleSynthesize = () => {
    if (!text.trim()) {
      toast.error('Enter text', { description: 'Please enter text to synthesize' })
      return
    }
    synthesizeMutation.mutate({ text, voice, language, speed, format })
  }

  // Keep voice and language consistent: picking a voice selects its language,
  // and picking a language selects the matching voice model.
  const handleVoiceChange = (nextVoice: string) => {
    setVoice(nextVoice)
    const match = voices.find((v) => v.id === nextVoice)
    if (match?.language) setLanguage(match.language)
  }

  const handleLanguageChange = (nextLanguage: string) => {
    setLanguage(nextLanguage)
    const match = voices.find((v) => v.language === nextLanguage)
    if (match) setVoice(match.id)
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
          {text.trim().length > 400 && (
            <p className="text-xs text-amber-600 dark:text-amber-500">
              Long text is synthesized on the CPU and takes proportionally
              longer (a measured 1,500 characters took ~3 minutes). Requests
              beyond the server&apos;s ~90-second window fail; for long
              passages, synthesize sentence by sentence.
            </p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <VoiceSelector voices={voices} selectedVoice={voice} onChange={handleVoiceChange} disabled={synthesizeMutation.isPending} />
          <div className="space-y-2">
            <Label htmlFor="language">Language</Label>
            <Select value={language} onValueChange={handleLanguageChange} disabled={synthesizeMutation.isPending}>
              <SelectTrigger><SelectValue /></SelectTrigger>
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

        <div className="space-y-2">
          <Label htmlFor="format">Output Format</Label>
          <Select value={format} onValueChange={setFormat} disabled={synthesizeMutation.isPending}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="wav">WAV (uncompressed)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Button
          onClick={handleSynthesize}
          disabled={synthesizeMutation.isPending || !text.trim() || !online}
          className="w-full"
          size="lg"
        >
          {synthesizeMutation.isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Synthesizing... (long text can take minutes)
            </>
          ) : (
            <>
              <Mic className="mr-2 h-4 w-4" />
              Synthesize
            </>
          )}
        </Button>

        {lastError && (
          <Alert variant="destructive" className="mt-3">
            <AlertTitle>Synthesis failed</AlertTitle>
            <AlertDescription>
              {lastError} Try again, shorten the text, or switch voices.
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
            <AudioPlayer src={audioSrc} audioRef={audioRef} />
            <div className="flex gap-2">
              <Button variant="outline" asChild>
                <a href={audioSrc} download={`tts-${voice}.${format}`}>
                  <Download className="mr-2 h-4 w-4" />
                  Download
                </a>
              </Button>
              <Button variant="default" onClick={() => audioRef.current?.play()}>
                <Play className="mr-2 h-4 w-4" />
                Play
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

/**
 * Honest registry status for the Voices tab. The full registry
 * (GET /tts/voices) is member-gated, so an anonymous visitor gets a 401 —
 * say that plainly instead of presenting the built-in list as everything.
 */
function RegistryStatus() {
  const { data, isLoading, error } = useTtsVoices()
  if (isLoading) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Checking the voice registry…
      </p>
    )
  }
  if (error) {
    const gated = isApiError(error) && error.status === 401
    return (
      <p className="text-sm text-muted-foreground">
        {gated
          ? 'The full voice registry is member-gated: sign in with an API key to list it. Synthesis uses the built-in MMS-TTS voices below, which need no credential.'
          : 'Voice registry unreachable right now. Synthesis uses the built-in MMS-TTS voices below.'}
      </p>
    )
  }
  if (!data) return null
  const providers = [...new Set(data.voices.map((v) => v.provider))].sort().join(', ')
  return (
    <p className="text-sm text-muted-foreground">
      Voice registry: {data.count} voice{data.count === 1 ? '' : 's'}
      {providers ? ` (${providers})` : ''}. The built-in MMS-TTS voices below are what synthesis uses.
    </p>
  )
}

function VoicesTab({ voices }: { voices: Voice[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Speaker className="h-5 w-5" />
          Available Voices
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <RegistryStatus />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {voices.map((voice) => (
            <Card key={voice.id} className={voice.is_default ? 'ring-2 ring-primary' : ''}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>{voice.name} {voice.is_default && <span className="ml-2 text-xs bg-primary/10 text-primary px-2 py-0.5 rounded">Default</span>}</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p><strong>ID:</strong> <code>{voice.id}</code></p>
                <p><strong>Language:</strong> {voice.language}</p>
                <p><strong>Gender:</strong> {voice.gender ?? 'neutral'}</p>
                {voice.description && <p><strong>Description:</strong> {voice.description}</p>}
                <p><strong>Publishable:</strong> {voice.is_default ? 'Yes' : 'No'}</p>
              </CardContent>
            </Card>
          ))}
        </div>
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

  const voices = FALLBACK_VOICES
  const defaultVoice = FALLBACK_VOICES.find((v) => v.is_default)?.id ?? FALLBACK_VOICES[0].id
  const status = statusData ?? { status: 'unknown', engine: 'unknown', available_voices: 0, gpu_available: false, supported_languages: [], supported_formats: [] }
  const online = status.status === 'ok'

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">TTS Studio</h1>
          <p className="text-muted-foreground">Text-to-speech synthesis for Tedim Zolai</p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`px-2 py-1 text-xs rounded-full ${status.status === 'ok' ? 'bg-green-500/20 text-green-500' : 'bg-red-500/20 text-red-500'}`}>
            {status.status === 'ok' ? '● Online' : '● Offline'}
          </span>
        </div>
      </div>

      <Tabs defaultValue="synthesize" className="space-y-4">
        <TabsList>
          <TabsTrigger value="synthesize">Synthesize</TabsTrigger>
          <TabsTrigger value="voices">Voices</TabsTrigger>
          <TabsTrigger value="status">Status</TabsTrigger>
        </TabsList>

        <TabsContent value="synthesize">
          <SynthesisTab voices={voices} defaultVoice={defaultVoice} online={online} />
        </TabsContent>

        <TabsContent value="voices">
          <VoicesTab voices={voices} />
        </TabsContent>

        <TabsContent value="status">
          <StatusTab status={status} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

// Need React for the AudioPlayer component
