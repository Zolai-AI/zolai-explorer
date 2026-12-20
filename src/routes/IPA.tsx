/**
 * IPA Bridge — IPA ↔ Zolai/Tedim orthography conversion.
 *
 * Calls the public `/api/v1/ipa/*` surface in zolai-core (see
 * `src/features/ipa/api`). No credential required.
 */

import { useRef, useState } from 'react'
import { BookOpen, Mic, Speaker, RefreshCw, Zap, Volume2, ChevronDown, ChevronRight } from 'lucide-react'
import { toast } from 'sonner'
import {
  useIPAToZolai,
  useZolaiToIPA,
  useIPARoundTrip,
  useIPAHealth,
  useConsonantMap,
  useVowelMap,
  useToneMap,
  type IPAToZolaiRequest,
  type ZolaiToIPARequest,
  type RoundTripRequest,
  type IPAMap,
} from '../features/ipa/api'
import { useWordSpeak } from '../features/word/api'
import { API_ORIGIN, isApiError } from '../lib/api'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Button } from '../components/ui/button'
import { Textarea } from '../components/ui/textarea'
import { Label } from '../components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select'
import { Badge } from '../components/ui/badge'
import { Alert, AlertDescription, AlertTitle } from '../components/ui/alert'
import { PageHeader } from '../components/PageHeader'
import { StatGrid } from '../components/StatGrid'
import { Metric } from '../components/StatTile'
const DIRECTIONS = [
  { value: 'ipa-to-zolai', label: 'IPA → Zolai', icon: Mic },
  { value: 'zolai-to-ipa', label: 'Zolai → IPA', icon: Speaker },
] as const

type Direction = (typeof DIRECTIONS)[number]['value']

export function IPA() {
  const { data: health, isLoading: healthLoading } = useIPAHealth()
  const ipaToZolai = useIPAToZolai()
  const zolaiToIpa = useZolaiToIPA()
  const roundTrip = useIPARoundTrip()
  const speakWord = useWordSpeak()
  const [audioSrc, setAudioSrc] = useState<string | null>(null)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const audioRef = useRef<HTMLAudioElement>(null)
  const [direction, setDirection] = useState<Direction>('ipa-to-zolai')
  const [input, setInput] = useState('')
  const [output, setOutput] = useState('')
  const [unmapped, setUnmapped] = useState<string[]>([])
  const [roundTripResult, setRoundTripResult] = useState<{
    zolai: string
    round_tripped_ipa: string
    is_stable: boolean
  } | null>(null)
  const [pending, setPending] = useState(false)

  const online = health?.status === 'ok' && !healthLoading

  // Mapping tables fetched live from the IPA bridge so they stop showing "—".
  const consonants = useConsonantMap()
  const vowels = useVowelMap()
  const tones = useToneMap()
  const mapsLoading = consonants.isPending || vowels.isPending || tones.isPending
  const mapsError = consonants.isError || vowels.isError || tones.isError
  const consonantCount = consonants.data ? Object.keys(consonants.data).length : null
  const vowelCount = vowels.data ? Object.keys(vowels.data).length : null
  const toneCount = tones.data ? Object.keys(tones.data).length : null

  const speakText = direction === 'ipa-to-zolai' ? output : input

  const handleSpeak = async () => {
    if (!speakText.trim()) return
    setIsSpeaking(true)
    try {
      const result = await speakWord.mutateAsync({
        text: speakText,
        voice: 'zolai-default',
        language: 'ctd',
        speed: 1.0,
        format: 'wav',
      })
      if (result.success && result.audio_url) {
        const src = API_ORIGIN ? `${API_ORIGIN}${result.audio_url}` : result.audio_url
        setAudioSrc(src)
        audioRef.current?.play().catch(() => {
          setIsSpeaking(false)
        })
      } else {
        setIsSpeaking(false)
        toast.error('Speak failed', {
          description: result.error ?? 'The API returned no audio for this text.',
        })
      }
    } catch (err) {
      // Speak used to fail silently here; say what went wrong instead.
      setIsSpeaking(false)
      toast.error('Speak failed', {
        description:
          isApiError(err) && err.kind === 'timeout'
            ? 'Synthesis did not finish in time. The voice model may still be loading — try again in a moment.'
            : err instanceof Error
              ? err.message
              : 'Synthesis request failed.',
      })
    } finally {
      setIsSpeaking(false)
    }
  }

  const handleConvert = async () => {
    const value = input.trim()
    if (!value) {
      toast.error('Enter text', { description: 'Nothing to convert.' })
      return
    }
    setPending(true)
    try {
      if (direction === 'ipa-to-zolai') {
        const res = await ipaToZolai.mutateAsync({
          ipa: value,
          apply_tones: true,
        } as IPAToZolaiRequest)
        setOutput(res.zolai)
        setUnmapped(res.unmapped)
        setRoundTripResult(null)
      } else {
        const res = await zolaiToIpa.mutateAsync({
          text: value,
          include_tones: true,
        } as ZolaiToIPARequest)
        setOutput(res.ipa)
        setUnmapped(res.unmapped)
        setRoundTripResult(null)
      }
    } catch (err: unknown) {
      toast.error('Conversion failed', {
        description: err instanceof Error ? err.message : 'Unknown error',
      })
    } finally {
      setPending(false)
    }
  }

  const handleRoundTrip = async () => {
    const value = input.trim()
    if (!value) {
      toast.error('Enter IPA text', { description: 'Nothing to round-trip.' })
      return
    }
    setPending(true)
    try {
      const res = await roundTrip.mutateAsync({ ipa: value } as RoundTripRequest)
      setRoundTripResult({
        zolai: res.zolai,
        round_tripped_ipa: res.round_tripped_ipa,
        is_stable: res.is_stable,
      })
      setOutput(res.zolai)
      setUnmapped([])
    } catch (err: unknown) {
      toast.error('Round-trip failed', {
        description: err instanceof Error ? err.message : 'Unknown error',
      })
    } finally {
      setPending(false)
    }
  }

  const handleSwap = () => {
    setDirection(direction === 'ipa-to-zolai' ? 'zolai-to-ipa' : 'ipa-to-zolai')
    const next = output
    setOutput(input)
    setInput(next)
    setRoundTripResult(null)
  }

  const DirectionIcon = DIRECTIONS.find((d) => d.value === direction)?.icon || Mic

  return (
    <div className="space-y-6">
      <PageHeader
        title="IPA Bridge"
        description="Convert between IPA transcription and Zolai/Tedim orthography."
        actions={
          <Badge variant={online ? 'default' : 'destructive'}>
            {online ? 'Online' : 'Offline'}
          </Badge>
        }
      />

      {!online && (
        <Alert variant="destructive">
          <AlertTitle>IPA bridge unavailable</AlertTitle>
          <AlertDescription>
            The IPA service did not respond. Check that zolai-core is running
            and reachable at the configured API origin.
          </AlertDescription>
        </Alert>
      )}

      <Card className="flex flex-col h-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <DirectionIcon className="h-5 w-5" />
            Conversion
          </CardTitle>
        </CardHeader>
        <CardContent className="flex-1 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <Select
              value={direction}
              onValueChange={(value: string) => setDirection(value as Direction)}
              disabled={!online || pending}
            >
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Direction" />
              </SelectTrigger>
              <SelectContent>
                {DIRECTIONS.map((d) => (
                  <SelectItem key={d.value} value={d.value}>
                    {d.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              onClick={handleSwap}
              disabled={!online || pending}
              variant="outline"
              size="icon"
              aria-label="Swap conversion direction"
            >
              <RefreshCw className="h-5 w-5" />
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="ipa-input">Input</Label>
              <Textarea
                id="ipa-input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  direction === 'ipa-to-zolai'
                    ? "e.g. pʰa˧˩.si˦.an˧˩"
                    : "e.g. pasian"
                }
                rows={5}
                className="resize-y font-mono text-sm"
                disabled={!online || pending}
              />
              <p className="text-xs text-muted-foreground">
                {input.length} characters
              </p>
            </div>
            <div className="space-y-2 flex flex-col">
              <div className="flex items-end gap-2">
                <Label htmlFor="ipa-output">Output</Label>
                {output && (
                  <>
                    <Button
                      onClick={() => {
                        navigator.clipboard.writeText(output)
                        toast('Copied to clipboard')
                      }}
                      variant="outline"
                      size="sm"
                    >
                      Copy
                    </Button>
                    <Button
                      onClick={handleSpeak}
                      disabled={!online || isSpeaking || speakWord.isPending || !speakText.trim()}
                      variant="outline"
                      size="sm"
                    >
                      {isSpeaking || speakWord.isPending ? (
                        <>
                          <Volume2 className="mr-1 size-3.5 animate-pulse" />
                          Speaking…
                        </>
                      ) : (
                        <>
                          <Volume2 className="mr-1 size-3.5" />
                          Speak
                        </>
                      )}
                    </Button>
                  </>
                )}
              </div>
              <Textarea
                id="ipa-output"
                value={output}
                readOnly
                rows={5}
                className="resize-y font-mono text-sm bg-muted/50"
                disabled
              />
              {unmapped.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  Unmapped segments: {unmapped.join(', ')}
                </p>
              )}
              {audioSrc && (
                <div className="flex items-center gap-2 mt-1">
                  <Volume2 className="size-4 text-primary" />
                  <audio
                    ref={audioRef}
                    src={audioSrc}
                    crossOrigin="anonymous"
                    className="hidden"
                    onError={() => setIsSpeaking(false)}
                  />
                  <span className="text-xs text-muted-foreground">Speaking “{speakText}”</span>
                </div>
              )}
            </div>
          </div>

          <div className="flex gap-2">
            <Button
              onClick={handleConvert}
              disabled={!online || pending || !input.trim()}
              className="w-full"
            >
              {pending ? <Zap className="mr-2 h-4 w-4 animate-spin" /> : null}
              Convert
            </Button>
            <Button
              onClick={handleRoundTrip}
              disabled={
                !online || pending || !input.trim() || direction !== 'ipa-to-zolai'
              }
              variant="outline"
            >
              Round-trip check
            </Button>
          </div>

          {roundTripResult && (
            <Card className="mt-4">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Zap className="h-5 w-5" />
                  Round-trip stability
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p>
                  <strong>Zolai:</strong> {roundTripResult.zolai}
                </p>
                <p>
                  <strong>Back to IPA:</strong>{' '}
                  {roundTripResult.round_tripped_ipa}
                </p>
                <Badge variant={roundTripResult.is_stable ? 'default' : 'secondary'}>
                  {roundTripResult.is_stable ? 'Stable' : 'Not stable'}
                </Badge>
              </CardContent>
            </Card>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5" /> Mapping tables
          </CardTitle>
        </CardHeader>
        <CardContent>
          <StatGrid columns={3}>
            <Metric
              label="Consonants"
              value={mapsLoading ? null : consonantCount}
              hint={mapsLoading ? 'Loading…' : 'consonant symbols'}
            />
            <Metric
              label="Vowels"
              value={mapsLoading ? null : vowelCount}
              hint={mapsLoading ? 'Loading…' : 'vowel symbols'}
            />
            <Metric
              label="Tones"
              value={mapsLoading ? null : toneCount}
              hint={mapsLoading ? 'Loading…' : 'tone numbers'}
            />
          </StatGrid>

          {mapsError && (
            <Alert variant="destructive" className="mt-3">
              <AlertTitle>Mapping tables unavailable</AlertTitle>
              <AlertDescription>
                The IPA bridge mapping tables did not load. Check that zolai-core
                is running and reachable at the configured API origin.
              </AlertDescription>
            </Alert>
          )}

          {!mapsLoading && !mapsError && (
            <>
              <p className="text-xs text-muted-foreground mt-3 mb-1">
                Mapping tables served by the IPA bridge. Inspect the active
                conversion tables below.
              </p>
              <MappingTable title="Consonants" map={consonants.data ?? {}} />
              <MappingTable title="Vowels" map={vowels.data ?? {}} />
              <MappingTable title="Tones" map={tones.data ?? {}} />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

/** One mapping table: IPA symbol → Zolai orthography, searchable/filterable. */
function MappingTable({
  title,
  map,
}: {
  title: string
  map: IPAMap
}) {
  const [open, setOpen] = useState(false)
  const entries = Object.entries(map).sort(([a], [b]) => a.localeCompare(b))
  const rows = entries.map(([ipa, zolai]) => ({
    ipa,
    zolai,
  }))

  return (
    <section className="mt-2">
      <Button
        onClick={() => setOpen((o) => !o)}
        variant="ghost"
        size="sm"
        className="w-full text-left font-medium text-sm"
      >
        {open ? <ChevronDown className="mr-2 size-4" /> : <ChevronRight className="mr-2 size-4" />}
        {title} ({entries.length})
      </Button>
      {open && (
        <div className="mt-2 space-y-1">
          {rows.length === 0 ? (
            <p className="text-xs text-muted-foreground italic">No entries.</p>
          ) : (
            <div className="overflow-x-auto border rounded bg-muted/50">
              <table className="w-full text-sm">
                <thead>
                  <tr>
                    <th className="text-left pb-1 text-xs text-muted-foreground uppercase font-medium w-1/3">
                      IPA
                    </th>
                    <th className="text-left pb-1 text-xs text-muted-foreground uppercase font-medium">
                      Zolai
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ ipa, zolai }) => (
                    <tr key={`${ipa}→${zolai}`} className="border-b border-border/50">
                      <td className="py-1 font-mono">{ipa}</td>
                      <td className="py-1">{zolai}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
