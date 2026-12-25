/**
 * STT Studio — Speech-to-text transcription using Core API /api/v1/stt/*
 *
 * Calls the public `/api/v1/stt/languages` and `/api/v1/stt/transcribe`
 * surface in zolai-core. No credential required.
 */

import { useState } from 'react'
import { Mic, Speaker, Volume2 } from 'lucide-react'
import { useSttLanguages, useSttTranscribe } from '../features/tts/api'
import type { SttTranscribe } from '../lib/schemas'
import { Card } from '../components/Card'
import { Empty } from '../components/Empty'
import { ErrorState } from '../components/ErrorState'
import { PageHeader } from '../components/PageHeader'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select'
import { Textarea } from '../components/ui/textarea'


export function STT() {
  const [audioUrl, setAudioUrl] = useState('')
  const [language, setLanguage] = useState<string>('')
  const languages = useSttLanguages()
  const transcribe = useSttTranscribe()
  const [result, setResult] = useState<SttTranscribe | null>(null)

  const handleTranscribe = async () => {
    if (!audioUrl.trim()) return
    try {
      const res = await transcribe.mutateAsync({
        audio_url: audioUrl,
        language: language || undefined,
      })
      setResult(res)
    } catch (err) {
      // errors surface via toast/error boundary
    }
  }

  const langOptions = languages.data?.languages ?? []

  if (languages.isError) {
    return <ErrorState error={languages.error} onRetry={() => languages.refetch()} />
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="STT"
        description="Transcribe audio to Zolai text. Public — no credential required."
        hint="Uses the zolai-STT integration on the Core API. A missing transcript is shown empty, not filled in."
        icon={<Mic className="size-5" aria-hidden />}
      />

      <Card>
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="form-field">
              <Label htmlFor="stt-audio-url">Audio URL</Label>
              <Input
                id="stt-audio-url"
                value={audioUrl}
                onChange={(e) => setAudioUrl(e.target.value)}
                placeholder="https://example.com/audio.wav"
              />
            </div>
            <div className="form-field">
              <Label htmlFor="stt-language">Language (optional)</Label>
              <Select value={language} onValueChange={setLanguage}>
                <SelectTrigger id="stt-language" className="w-full">
                  <SelectValue placeholder="auto-detect" />
                </SelectTrigger>
                <SelectContent>
                  {langOptions.map((l) => (
                    <SelectItem key={l.code} value={l.code}>
                      {l.name} ({l.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <Button
            onClick={handleTranscribe}
            disabled={transcribe.isPending || !audioUrl.trim()}
            className="w-full"
          >
            {transcribe.isPending ? 'Transcribing…' : 'Transcribe audio'}
            <Volume2 className="ml-2 size-4" aria-hidden />
          </Button>

          {result && (
            <Card className="mt-4 border-l-4 border-l-primary">
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-medium">Transcription</span>
                </div>
                <Textarea value={result.text} readOnly rows={4} className="mb-2" />
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">Language</p>
                    <p className="font-mono">{result.language}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Confidence</p>
                    <p className="font-mono">
                      {result.confidence?.toFixed(2) ?? '—'}
                    </p>
                  </div>
                </div>
                {result.duration_seconds != null && (
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-xs text-muted-foreground">Duration</p>
                      <p className="font-mono">{result.duration_seconds.toFixed(2)}s</p>
                    </div>
                  </div>
                )}
              </div>
            </Card>
          )}

          {!result && !transcribe.isPending && (
            <Empty
              title="No transcription yet"
              hint="Enter an audio URL above and press Transcribe. Supported languages are fetched live from the STT backend."
              icon={<Speaker className="size-5" aria-hidden />}
            />
          )}
        </div>
      </Card>
    </div>
  )
}
