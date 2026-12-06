import { useState } from 'react'
import { Volume2, ScrollText } from 'lucide-react'
import { useTtsGenerations, useTtsVoice, useTtsVoices } from '../features/tts/api'
import { Card } from '../components/Card'
import { Empty } from '../components/Empty'
import { ErrorState } from '../components/ErrorState'
import { PageHeader } from '../components/PageHeader'
import { RawJson } from '../components/RawJson'
import { Skeleton } from '../components/Skeleton'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { formatCount } from '../lib/format'
import { documentedPath } from '../lib/endpoints'

const VOICES_LIMIT = 50

export function Tts() {
  const [selectedVoiceKey, setSelectedVoiceKey] = useState<string | null>(null)
  const [generationsLimit, setGenerationsLimit] = useState(VOICES_LIMIT)

  const voices = useTtsVoices()
  const voice = selectedVoiceKey ? useTtsVoice(selectedVoiceKey) : null
  const generations = useTtsGenerations(undefined, generationsLimit)

  const voiceList = voices.data?.voices ?? []
  const generationList = generations.data?.generations ?? []

  if (voices.isError) {
    return <ErrorState error={voices.error} compact />
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="TTS voice registry"
        icon={<Volume2 className="size-5" aria-hidden />}
        description={
          <>
            Active voices from the shared zolai-core TTS registry{' '}
            <code className="font-mono">{documentedPath('tts.voices.list')}</code>{' '}
            and the generation log. Member-gated, read-only — no write or publish
            surface here; publishing is gated in the zolai-tts manifest flow.
          </>
        }
      />

      {/* Voices section */}
      <Card title="Voices" subtitle={`GET /api/v1/tts/voices · ${formatCount(voices.data?.count ?? 0)}`}>
        {voices.isPending ? (
          <div className="flex flex-col gap-3">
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
                      <Button variant="outline" size="xs" onClick={(e) => {
                        e.stopPropagation()
                        setSelectedVoiceKey(v.voice_key)
                      }}>
                        Open
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>

      {/* Voice detail section */}
      {selectedVoiceKey && (
        <Card title={`Voice · ${selectedVoiceKey}`} subtitle="GET /api/v1/tts/voices/{voice_key}">
          {voice?.isPending ? (
            <Skeleton className="h-8 w-48" />
          ) : voice?.isError ? (
            <ErrorState error={voice.error} compact />
          ) : voice?.data ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-2">
                <p className="font-medium">Voice key</p>
                <p className="font-mono text-sm">{voice.data.voice_key}</p>
              </div>
              <div className="flex flex-col gap-2">
                <p className="font-medium">Provider</p>
                <p className="font-mono text-sm">{voice.data.provider}</p>
              </div>
              <div className="flex flex-col gap-2">
                <p className="font-medium">Provider voice id</p>
                <p className="font-mono text-sm">{voice.data.provider_voice_id}</p>
              </div>
              <div className="flex flex-col gap-2">
                <p className="font-medium">Style default</p>
                <p className="text-sm">{voice.data.style_default ?? '—'}</p>
              </div>
              <div className="flex flex-col gap-2">
                <p className="font-medium">Active</p>
                <p className="text-sm">{voice.data.is_active ? 'yes' : 'no'}</p>
              </div>
              <div className="flex flex-col gap-2">
                <p className="font-medium">Legal status</p>
                <p className="font-mono text-xs">{voice.data.legal_status}</p>
              </div>
              <div className="flex flex-col gap-2">
                <p className="font-medium">Publishable</p>
                <p className="text-sm">{voice.data.publishable ? 'yes' : 'no'}</p>
              </div>
              <div className="flex flex-col gap-2">
                <p className="font-medium">Legal notes</p>
                <p className="text-sm">{voice.data.legal_notes ?? '—'}</p>
              </div>
            </div>
          ) : null}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSelectedVoiceKey(null)}
            disabled={voice?.isPending}
          >
            {voice?.isPending ? 'Loading…' : 'Back to voice list'}
          </Button>
          <RawJson data={voice?.data ?? null} label="raw voice payload" />
        </Card>
      )}

      {/* Generations section */}
      <Card
        title="Generation log"
        subtitle={`GET /api/v1/tts/generations · ${formatCount(generations.data?.count ?? 0)}`}
        actions={
          <div className="flex items-center gap-2">
            <Input
              type="number"
              min="1"
              max="500"
              value={generationsLimit}
              onChange={(e) => {
                const n = Number.parseInt(e.target.value, 10)
                if (Number.isFinite(n) && n >= 1 && n <= 500) setGenerationsLimit(n)
              }}
              className="w-20 h-9 text-xs"
            />
          </div>
        }
      >
        {generations.isPending ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-12 w-48" />
            <Skeleton className="h-12 w-32" />
            <Skeleton className="h-12 w-24" />
          </div>
        ) : generations.isError ? (
          <ErrorState error={generations.error} compact />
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
      </Card>
    </div>
  )
}
