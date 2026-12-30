/**
 * STT Studio — Speech-to-text transcription using Core API /api/v1/stt/*
 *
 * Calls the public `/api/v1/stt/languages` and `/api/v1/stt/transcribe`
 * surface in zolai-core. Transcribe is a multipart upload (`audio` file +
 * `language` form field). No credential required.
 */

import { useState } from 'react'
import { Mic, Speaker, Volume2 } from 'lucide-react'
import { fetchAudioBlob, useSttLanguages, useSttTranscribe } from '../features/tts/api'
import { SpeakAudio, useSpeakPlayback } from '../components/SpeakAudio'
import type { SttTranscribe } from '../lib/schemas'
import { Card } from '../components/Card'
import { Empty } from '../components/Empty'
import { ErrorState } from '../components/ErrorState'
import { Notice } from '../components/Notice'
import { PageHeader } from '../components/PageHeader'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select'
import { Textarea } from '../components/ui/textarea'

export function STT() {
  const [file, setFile] = useState<File | null>(null)
  const [audioUrl, setAudioUrl] = useState('')
  const [language, setLanguage] = useState('ctd')
  const languages = useSttLanguages()
  const transcribe = useSttTranscribe()
  const playback = useSpeakPlayback()
  const [result, setResult] = useState<SttTranscribe | null>(null)
  const [submitError, setSubmitError] = useState<unknown>(null)
  const [playError, setPlayError] = useState<unknown>(null)

  const serviceAvailable = languages.data?.service_available === true
  const canSubmit = serviceAvailable && Boolean(file || audioUrl.trim())

  const handleTranscribe = async () => {
    if (!canSubmit) return
    setSubmitError(null)
    setPlayError(null)
    setResult(null)
    playback.clear()
    try {
      const audio = file ?? (await fetchAudioBlob(audioUrl.trim()))
      const res = await transcribe.mutateAsync({
        audio,
        filename: file?.name ?? 'audio.wav',
        language,
      })
      setResult(res)
      if (res.audio_url) playback.attach(res.audio_url)
    } catch (err) {
      setSubmitError(err)
    }
  }

  const langOptions = languages.data?.languages ?? []

  if (languages.isPending) {
    return <Card><div className="p-4" aria-busy="true">Loading speech service status…</div></Card>
  }

  if (languages.isError) {
    return <ErrorState error={languages.error} onRetry={() => languages.refetch()} />
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="STT"
        description="Transcribe audio to Zolai text. Public — no credential required."
        hint="The Core API accepts an uploaded audio file. A missing transcript is shown empty, not filled in."
        icon={<Mic className="size-5" aria-hidden />}
      />

      {languages.data && !serviceAvailable && (
        <Notice tone="warning" title="STT service is not available">
          Core reports that transcription is unavailable. Submission is disabled until the service
          reports that it is available.
        </Notice>
      )}

      {serviceAvailable && langOptions.length === 0 && (
        <Notice tone="info" title="STT is available, but no language list was returned">
          The service reports that it is available. The language catalog is empty, so the request
          keeps the current language code rather than inventing options.
        </Notice>
      )}

      <Card>
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="form-field">
              <Label htmlFor="stt-audio-file">Audio file</Label>
              <Input
                id="stt-audio-file"
                type="file"
                accept="audio/*,.wav,.mp3,.ogg,.webm,.m4a"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </div>
            <div className="form-field">
              <Label htmlFor="stt-language">Language</Label>
              <Select value={language} onValueChange={setLanguage}>
                <SelectTrigger id="stt-language" className="w-full">
                  <SelectValue placeholder="ctd" />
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

          <div className="form-field">
            <Label htmlFor="stt-audio-url">Or audio URL</Label>
            <Input
              id="stt-audio-url"
              value={audioUrl}
              onChange={(e) => setAudioUrl(e.target.value)}
              placeholder="https://example.com/audio.wav"
            />
            <p className="text-xs text-muted-foreground">
              The URL is downloaded in the browser and uploaded as the <code className="font-mono">audio</code>{' '}
              file the API requires. A file chosen above is used first.
            </p>
          </div>

          <Button
            onClick={() => void handleTranscribe()}
            disabled={transcribe.isPending || !canSubmit}
            className="w-full"
          >
            {transcribe.isPending ? 'Transcribing…' : 'Transcribe audio'}
            <Volume2 className="ml-2 size-4" aria-hidden />
          </Button>

          {submitError !== null && <ErrorState error={submitError} compact />}

          {result && (
            <Card className="mt-4 border-l-4 border-l-primary">
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-medium">
                    {result.service_available ? 'Transcription' : 'Transcription unavailable'}
                  </span>
                </div>
                {result.service_available && result.note && (
                  <Notice tone="warning" title="Server note">
                    {result.note}
                  </Notice>
                )}
                <Textarea
                  value={result.text}
                  readOnly
                  rows={4}
                  className="mb-2 min-h-24 resize-y field-sizing-fixed"
                />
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
                {playback.audioSrc && (
                  <Button
                    type="button"
                    variant="outline"
                    className="max-lg:h-10"
                    onClick={playback.play}
                  >
                    {playback.playing ? 'Playing\u2026' : 'Play transcript'}
                  </Button>
                )}
              </div>
            </Card>
          )}

          <SpeakAudio
            audioRef={playback.audioRef}
            audioSrc={playback.audioSrc}
            playback={playback}
            onError={setPlayError}
          />
          {playError !== null && <ErrorState error={playError} compact />}

          {!result && !transcribe.isPending && !submitError && (
            <Empty
              title="No transcription yet"
              hint="Choose an audio file or paste a URL, then press Transcribe. Supported languages are fetched live from the STT backend."
              icon={<Speaker className="size-5" aria-hidden />}
            />
          )}
        </div>
      </Card>
    </div>
  )
}
