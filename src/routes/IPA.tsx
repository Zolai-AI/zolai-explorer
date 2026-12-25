/**
 * IPA Bridge — IPA ↔ Zolai/Tedim orthography conversion.
 *
 * Calls the public `/api/v1/ipa/*` surface in zolai-core (see
 * `src/features/ipa/api`). No credential required.
 */

import { useEffect, useState } from 'react'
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
import { peekCachedSpeak, resolveCachedSpeak } from '../features/tts/api'
import { isApiError } from '../lib/api'
import { SpeakAudio, useSpeakPlayback } from '../components/SpeakAudio'
import { Notice } from '../components/Notice'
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
  const playback = useSpeakPlayback()
  const [speakPending, setSpeakPending] = useState(false)
  const [speakError, setSpeakError] = useState<string | null>(null)
  const [playError, setPlayError] = useState<string | null>(null)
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

  useEffect(() => {
    playback.clear()
    setSpeakError(null)
    setPlayError(null)
    // Clear the player when the spoken text changes. Stored clips stay in the cache.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speakText])

  const handleSpeak = async () => {
    if (!speakText.trim() || speakPending) return
    setSpeakError(null)
    setPlayError(null)
    const input = {
      text: speakText,
      voice: 'zolai-default',
      language: 'ctd',
      speed: 1.0,
      format: 'wav',
    }
    const cached = peekCachedSpeak(input)
    if (cached) {
      playback.attachAndPlay(cached.playableUrl, cached.blobUrl)
      return
    }
    setSpeakPending(true)
    try {
      const result = await resolveCachedSpeak(input)
      if (result.success && result.playableUrl) {
        playback.attachAndPlay(result.playableUrl, result.blobUrl)
      } else {
        setSpeakError(result.error ?? 'Synthesis returned no audio.')
      }
    } catch (err) {
      setSpeakError(isApiError(err) ? err.message : 'Synthesis failed.')
    } finally {
      setSpeakPending(false)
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
        hint="Public on Core. Mapping tables and conversions come from the API — an empty field is shown empty, not guessed."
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
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="form-field min-w-0 flex-1 sm:max-w-xs">
              <Label htmlFor="ipa-direction">Direction</Label>
              <Select
                value={direction}
                onValueChange={(value: string) => setDirection(value as Direction)}
                disabled={!online || pending}
              >
                <SelectTrigger id="ipa-direction" className="w-full">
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
            </div>
            <Button
              onClick={handleSwap}
              disabled={!online || pending}
              variant="outline"
              size="icon"
              className="size-8 max-lg:size-10"
              aria-label="Swap conversion direction"
            >
              <RefreshCw className="h-5 w-5" />
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="form-field">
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
                className="min-h-24 resize-y field-sizing-fixed font-mono text-sm"
                disabled={!online || pending}
              />
              <p className="text-xs text-muted-foreground">
                {input.length} characters
              </p>
            </div>
            <div className="form-field">
              <Label htmlFor="ipa-output">Output</Label>
              <Textarea
                id="ipa-output"
                value={output}
                readOnly
                rows={5}
                className="min-h-24 resize-y field-sizing-fixed font-mono text-sm bg-muted/50"
                disabled
              />
              {output && (
                <div className="flex flex-wrap items-center gap-2">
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
                    onClick={() => void handleSpeak()}
                    disabled={!online || speakPending || !speakText.trim()}
                    variant="outline"
                    size="sm"
                  >
                    {speakPending || playback.playing ? (
                      <>
                        <Volume2 className="mr-1 size-3.5 animate-pulse" />
                        {speakPending ? 'Speaking…' : 'Replay'}
                      </>
                    ) : (
                      <>
                        <Volume2 className="mr-1 size-3.5" />
                        {playback.audioSrc ? 'Replay' : 'Speak'}
                      </>
                    )}
                  </Button>
                </div>
              )}
              {unmapped.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  Unmapped segments: {unmapped.join(', ')}
                </p>
              )}
              <SpeakAudio
                audioRef={playback.audioRef}
                audioSrc={playback.audioSrc}
                playback={playback}
                onError={setPlayError}
              />
              {playback.audioSrc && (
                <div className="flex items-center gap-2 mt-1">
                  <Volume2 className="size-4 text-primary" />
                  <span className="text-xs text-muted-foreground">Speaking “{speakText}”</span>
                </div>
              )}
              {(speakError || playError) && (
                <Notice tone="danger" title="Speak failed">
                  {speakError ?? playError}
                </Notice>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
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
              className="w-full"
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
