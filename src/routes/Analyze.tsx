import { useState, type FormEvent } from 'react'
import { Info, ScanText, Split, Tags } from 'lucide-react'
import { toast } from 'sonner'
import {
  useAnalyzeParagraph,
  useAnalyzeSentence,
  usePosTag,
  useSyllabify,
} from '../features/analyze/api'
import { Card } from '../components/Card'
import { PageHeader } from '../components/PageHeader'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Textarea } from '../components/ui/textarea'
import { Alert, AlertDescription, AlertTitle } from '../components/ui/alert'
import { Badge } from '../components/ui/badge'
import { Empty } from '../components/Empty'
import { ErrorState } from '../components/ErrorState'
import { Metric } from '../components/StatTile'
import { StatGrid } from '../components/StatGrid'
import { RawJson } from '../components/RawJson'
import { Skeleton } from '../components/Skeleton'
import { formatCount } from '../lib/format'
import type { ParagraphAnalysis, PosAnalysis, SentenceAnalysis, SyllableAnalysis } from '../lib/schemas'

const TABS = ['sentence', 'paragraph', 'pos', 'syllable'] as const
type Tab = (typeof TABS)[number]

const TAB_LABEL: Record<Tab, string> = {
  sentence: 'Sentence',
  paragraph: 'Paragraph',
  pos: 'POS tag',
  syllable: 'Syllabify',
}

function isTab(value: string): value is Tab {
  return (TABS as readonly string[]).includes(value)
}

export function Analyze() {
  const [tab, setTab] = useState<Tab>('sentence')
  const [text, setText] = useState('')
  const [word, setWord] = useState('')
  const sentence = useAnalyzeSentence()
  const paragraph = useAnalyzeParagraph()
  const pos = usePosTag()
  const syllabify = useSyllabify()

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (tab === 'syllable') {
      const w = word.trim()
      if (!w) {
        toast.error('Enter a word to syllabify.')
        return
      }
      syllabify.mutate(w)
      return
    }
    const value = text.trim()
    if (!value) {
      toast.error('Enter some Zolai text to analyze.')
      return
    }
    if (tab === 'sentence') sentence.mutate(value)
    else if (tab === 'paragraph') paragraph.mutate(value)
    else pos.mutate(value)
  }

  const active =
    tab === 'sentence'
      ? sentence
      : tab === 'paragraph'
        ? paragraph
        : tab === 'pos'
          ? pos
          : syllabify

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Analyze"
        icon={<ScanText className="size-5" aria-hidden />}
        description="Segment, tag, and syllabify Zolai text with the live analysis endpoints."
        hint="Sentence and paragraph analysis, POS tagging, and syllabification each call a real API route. Empty POS, grammar, and entity arrays are rendered as not populated — never filled in."
      />

      <div className="flex flex-wrap gap-2" role="group" aria-label="Analysis type">
        {TABS.map((t) => (
          <Button
            key={t}
            type="button"
            variant={tab === t ? 'secondary' : 'outline'}
            aria-pressed={tab === t}
            className="max-lg:h-10"
            onClick={() => {
              if (isTab(t)) setTab(t)
            }}
          >
            {TAB_LABEL[t]}
          </Button>
        ))}
      </div>

      <Card title={TAB_LABEL[tab]}>
        <form onSubmit={submit} className="flex flex-col gap-3">
          {tab === 'syllable' ? (
            <Input
              type="text"
              value={word}
              onChange={(e) => setWord(e.target.value)}
              placeholder="Enter a Zolai word, e.g. Pasian"
              className="h-10 font-mono"
              aria-label="Word to syllabify"
            />
          ) : (
            <Textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder={
                tab === 'sentence'
                  ? 'Paste a Zolai sentence…'
                  : tab === 'paragraph'
                    ? 'Paste a Zolai paragraph…'
                    : 'Paste a Zolai sentence for POS tagging…'
              }
              className="min-h-24"
              aria-label="Text to analyze"
            />
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" disabled={active.isPending} className="h-10">
              {tab === 'pos' ? (
                <Tags size={14} aria-hidden />
              ) : tab === 'syllable' ? (
                <Split size={14} aria-hidden />
              ) : (
                <ScanText size={14} aria-hidden />
              )}
              {tab === 'syllable' ? 'Syllabify' : 'Analyze'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="h-10"
              onClick={() => {
                if (tab === 'syllable') setWord('')
                else setText('')
              }}
            >
              Clear
            </Button>
          </div>
        </form>
      </Card>

      {active.isPending ? (
        <Card title="Result">
          <AnalysisSkeleton />
        </Card>
      ) : active.isError ? (
        <Card title="Result">
          <ErrorState error={active.error} compact />
        </Card>
      ) : null}

      {tab === 'sentence' && sentence.data ? (
        <SentenceResult data={sentence.data} />
      ) : tab === 'paragraph' && paragraph.data ? (
        <ParagraphResult data={paragraph.data} />
      ) : tab === 'pos' && pos.data ? (
        <PosResult data={pos.data} />
      ) : tab === 'syllable' && syllabify.data ? (
        <SyllableResult data={syllabify.data} />
      ) : !active.isPending && !active.isError ? (
        <Card title="Result">
          <Empty
            icon={
              tab === 'pos' ? (
                <Tags size={24} aria-hidden />
              ) : tab === 'syllable' ? (
                <Split size={24} aria-hidden />
              ) : (
                <ScanText size={24} aria-hidden />
              )
            }
            title={`No ${TAB_LABEL[tab].toLowerCase()} result yet`}
            hint={
              tab === 'syllable'
                ? 'Enter a word above and run syllabification.'
                : 'Enter text above and run analysis.'
            }
          />
        </Card>
      ) : null}
    </div>
  )
}

function SentenceResult({ data }: { data: SentenceAnalysis }) {
  const hasPos = data.pos.length > 0
  const hasEntities = data.entities.length > 0

  return (
    <div className="flex flex-col gap-4">
      <StatGrid columns={4}>
        <Metric label="Tokens" value={data.token_count || data.tokens.length} />
        <Metric label="POS tags" value={hasPos ? data.pos.length : '—'} />
        <Metric label="Entities" value={hasEntities ? data.entities.length : '—'} />
        <Metric label="Language" value={data.language || '—'} />
      </StatGrid>

      <Card title="Tokens">
        {data.tokens.length === 0 ? (
          <Empty
            icon={<Info size={20} aria-hidden />}
            title="0 tokens"
            hint="The tokeniser returned an empty list for this input."
          />
        ) : (
          <ol className="mt-2 flex flex-wrap gap-1.5">
            {data.tokens.map((token, index) => (
              <li
                key={`${token}-${index}`}
                className="rounded-md border bg-muted px-2 py-1 font-mono text-xs text-foreground"
              >
                <span className="mr-1.5 text-[10px] text-muted-foreground">{index + 1}</span>
                {token}
              </li>
            ))}
          </ol>
        )}
      </Card>

      <Card title="Part-of-speech tags">
        {hasPos ? (
          <ol className="flex flex-wrap gap-1.5">
            {data.pos.map((tag, index) => (
              <li key={`${tag}-${index}`}><Badge variant="secondary" className="font-mono">{tag}</Badge></li>
            ))}
          </ol>
        ) : (
          <Empty compact title="POS unavailable" hint="The endpoint returned no part-of-speech tags for this analysis." />
        )}
      </Card>

      <Card title="Grammar">
        {data.grammar.length > 0 ? (
          <RawJson data={data.grammar} label="returned grammar analysis" />
        ) : (
          <Empty compact title="Grammar unavailable" hint="The endpoint returned no grammar analysis for this input." />
        )}
      </Card>

      <Card title="Analysis" subtitle={`source: ${data.analysis_source}`}>
        {Object.keys(data.analysis).length > 0 ? (
          <RawJson data={data.analysis} label="returned sentence analysis" />
        ) : (
          <Empty compact title="Analysis unavailable" hint={`analysis_source=${data.analysis_source}`} />
        )}
      </Card>

      <Card title="Entities and provenance" subtitle={`entities_source=${data.entities_source}`}>
        {hasEntities ? (
          <RawJson data={data.entities} label="returned entities" />
        ) : (
          <Empty compact title="Entities unavailable" hint={`entities_source=${data.entities_source}`} />
        )}
      </Card>

      {!hasPos && data.grammar.length === 0 && !hasEntities && (
        <Alert>
          <Info aria-hidden />
          <AlertTitle>Tagging not populated upstream</AlertTitle>
          <AlertDescription>
            This response returned empty <span className="font-mono">pos</span>,{' '}
            <span className="font-mono">grammar</span> and <span className="font-mono">entities</span>{' '}
            fields. The panels above do not infer replacements.
          </AlertDescription>
        </Alert>
      )}

      <RawJson data={data} label="raw /analyze/sentence" />
    </div>
  )
}

function tokensPerSentenceLabel(data: ParagraphAnalysis): string {
  const raw = data.analysis['tokens_per_sentence']
  if (!Array.isArray(raw) || raw.length === 0) return '—'
  const nums = raw.filter((value): value is number => typeof value === 'number')
  if (nums.length === 0) return '—'
  const total = nums.reduce((sum, value) => sum + value, 0)
  return formatCount(Math.round(total / nums.length))
}

function ParagraphResult({ data }: { data: ParagraphAnalysis }) {
  return (
    <div className="flex flex-col gap-4">
      <StatGrid columns={2}>
        <Metric label="Sentences" value={data.sentences.length} />
        <Metric label="Tokens/sentence" value={tokensPerSentenceLabel(data)} />
      </StatGrid>
      <Card title="Sentences">
        {data.sentences.length === 0 ? (
          <Empty
            icon={<Info size={20} aria-hidden />}
            title="No sentences"
            hint="The segmenter returned no sentences."
          />
        ) : (
          <ol className="flex flex-col gap-2">
            {data.sentences.map((s, i) => (
              <li
                key={`${i}-${s.slice(0, 24)}`}
                className="rounded-md border bg-muted px-3 py-2 text-sm text-foreground"
              >
                <span className="mr-2 text-[10px] text-muted-foreground">{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
        )}
      </Card>
      <RawJson data={data} label="raw /analyze/paragraph" />
    </div>
  )
}

function PosResult({ data }: { data: PosAnalysis }) {
  return (
    <div className="flex flex-col gap-4">
      <StatGrid columns={3}>
        <Metric label="Tokens" value={data.tokens.length} />
        <Metric label="Unique POS" value={new Set(data.tokens.map((t) => t.pos)).size} />
        <Metric label="Text length" value={data.text.length} />
      </StatGrid>
      <Card title="POS tokens">
        {data.tokens.length === 0 ? (
          <Empty
            icon={<Tags size={20} aria-hidden />}
            title="No tokens"
            hint="The POS tagger returned no tokens."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[10px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-2 py-1.5">#</th>
                  <th className="px-2 py-1.5">Word</th>
                  <th className="px-2 py-1.5">POS</th>
                </tr>
              </thead>
              <tbody>
                {data.tokens.map((t, i) => (
                  <tr key={`${t.word}-${i}`} className="border-t border-border/60">
                    <td className="px-2 py-1.5 text-muted-foreground">{i + 1}</td>
                    <td className="px-2 py-1.5 font-mono text-foreground">{t.word}</td>
                    <td className="px-2 py-1.5">
                      <Badge variant="secondary" className="font-mono">
                        {t.pos}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <RawJson data={data} label="raw /linguistics/pos" />
    </div>
  )
}

function SyllableResult({ data }: { data: SyllableAnalysis }) {
  return (
    <div className="flex flex-col gap-4">
      <StatGrid columns={3}>
        <Metric label="Word" value={data.word || '—'} />
        <Metric label="Syllables" value={data.count} />
        <Metric label="Parts" value={data.syllables.length} />
      </StatGrid>
      <Card title="Syllabification">
        {data.syllables.length === 0 ? (
          <Empty
            icon={<Split size={20} aria-hidden />}
            title="No syllables"
            hint="The syllabifier returned no parts."
          />
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {data.syllables.map((s, i) => (
              <span
                key={`${s}-${i}`}
                className="rounded-md border bg-muted px-3 py-1.5 font-mono text-sm text-foreground"
              >
                {s}
              </span>
            ))}
          </div>
        )}
      </Card>
      <RawJson data={data} label="raw /linguistics/syllable" />
    </div>
  )
}

function AnalysisSkeleton() {
  return (
    <div className="space-y-2.5" aria-busy="true">
      {[92, 78, 84, 60].map((width) => (
        <Skeleton key={width} className="h-3" style={{ width: `${width}%` }} />
      ))}
      <span className="sr-only">Loading…</span>
    </div>
  )
}
