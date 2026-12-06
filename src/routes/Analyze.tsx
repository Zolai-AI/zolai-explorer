import { useState, type FormEvent } from 'react'
import { Info, ScanText, Split, Tags } from 'lucide-react'
import { toast } from 'sonner'
import {
  useAnalyzeParagraph,
  useAnalyzeSentence,
  usePosTag,
  useSyllabify,
} from '../features/analyze/api'
import { Card } from '../components/ui/card'
import { Button } from '../components/ui/button'
import { Textarea } from '../components/ui/textarea'
import { Alert, AlertDescription, AlertTitle } from '../components/ui/alert'
import { Badge } from '../components/ui/badge'
import { Empty } from '../components/Empty'
import { ErrorState } from '../components/ErrorState'
import { Metric } from '../components/StatTile'
import { StatGrid } from '../components/StatGrid'
import { RawJson } from '../components/RawJson'
import { Skeleton } from '../components/ui/skeleton'

const TABS = ['sentence', 'paragraph', 'pos', 'syllable'] as const
type Tab = (typeof TABS)[number]

const TAB_LABEL: Record<Tab, string> = {
  sentence: 'Sentence',
  paragraph: 'Paragraph',
  pos: 'POS tag',
  syllable: 'Syllabify',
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
    <div className="flex flex-col gap-4">
      <header>
        <h2 className="page-title">Analyze</h2>
        <p className="page-subtitle">
          Linguistic analysis: sentence/paragraph segmentation, POS tagging, and syllabification.
        </p>
      </header>

      <section className="flex flex-wrap items-center gap-2">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={[
              'rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition-colors',
              tab === t
                ? 'border-primary/40 bg-primary/10 text-primary'
                : 'border-border text-text-muted hover:text-text',
            ].join(' ')}
            aria-pressed={tab === t}
          >
            {TAB_LABEL[t]}
          </button>
        ))}
      </section>

      <Card title={TAB_LABEL[tab]}>
        <form onSubmit={submit} className="flex flex-col gap-3">
          {tab === 'syllable' ? (
            <input
              type="text"
              value={word}
              onChange={(e) => setWord(e.target.value)}
              placeholder="Enter a Zolai word, e.g. Pasian"
              className="w-full rounded-xl border border-border bg-surface-alt px-3 py-2 font-mono text-[13px] text-text placeholder:text-text-muted/40 focus:outline-none focus:ring-1 focus:ring-primary/30"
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
              className="min-h-[96px]"
              aria-label="Text to analyze"
            />
          )}
          <div className="flex items-center gap-2">
            <Button type="submit" disabled={active.isPending}>
              {tab === 'pos' ? <Tags size={14} aria-hidden /> : tab === 'syllable' ? <Split size={14} aria-hidden /> : <ScanText size={14} aria-hidden />}
              {tab === 'syllable' ? 'Syllabify' : 'Analyze'}
            </Button>
            <Button
              type="button"
              variant="ghost"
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
            icon={tab === 'pos' ? <Tags size={24} aria-hidden /> : tab === 'syllable' ? <Split size={24} aria-hidden /> : <ScanText size={24} aria-hidden />}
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

function SentenceResult({ data }: { data: import('../lib/schemas').SentenceAnalysis }) {
  const hasPos = data.pos.length > 0
  const hasEntities = data.entities.length > 0
  const grammarKeys = Object.keys(data.grammar ?? {})

  return (
    <div className="flex flex-col gap-4">
      <StatGrid columns={4}>
        <Metric label="Tokens" value={data.tokens.length} />
        <Metric label="POS tags" value={hasPos ? data.pos.length : '—'} />
        <Metric label="Entities" value={hasEntities ? data.entities.length : '—'} />
        <Metric label="Grammar keys" value={grammarKeys.length > 0 ? grammarKeys.length : '—'} />
      </StatGrid>

      <Card title="Tokens">
        {data.tokens.length === 0 ? (
          <Empty icon={<Info size={20} aria-hidden />} title="0 tokens" hint="The tokeniser returned an empty list for this input." />
        ) : (
          <ol className="mt-2 flex flex-wrap gap-1.5">
            {data.tokens.map((token, index) => (
              <li
                key={`${token}-${index}`}
                className="rounded-md border border-border bg-surface-alt px-2 py-1 font-mono text-[12px] text-text"
              >
                <span className="mr-1.5 text-[10px] text-text-muted/60">{index + 1}</span>
                {token}
              </li>
            ))}
          </ol>
        )}
      </Card>

      {!hasPos && !hasEntities && (
        <Alert>
          <Info aria-hidden />
          <AlertTitle>Tagging not populated upstream</AlertTitle>
          <AlertDescription>
            The live deployment returns <span className="font-mono">pos</span>,{' '}
            <span className="font-mono">grammar</span> and <span className="font-mono">entities</span>{' '}
            as empty arrays. Tagging is planned behind the same endpoint.
          </AlertDescription>
        </Alert>
      )}

      <RawJson data={data} label="raw /analyze/sentence" />
    </div>
  )
}

function ParagraphResult({ data }: { data: import('../lib/schemas').ParagraphAnalysis }) {
  return (
    <div className="flex flex-col gap-4">
      <StatGrid columns={4}>
        <Metric label="Sentences" value={data.sentences.length} />
        <Metric
          label="Tokens/sentence"
          value={
            data.sentences.length === 0
              ? '—'
              : '—'
          }
        />
      </StatGrid>
      <Card title="Sentences">
        {data.sentences.length === 0 ? (
          <Empty icon={<Info size={20} aria-hidden />} title="No sentences" hint="The segmenter returned no sentences." />
        ) : (
          <ol className="flex flex-col gap-2">
            {data.sentences.map((s, i) => (
              <li key={`${i}-${s.slice(0, 24)}`} className="rounded-md border border-border bg-surface-alt px-3 py-2 text-[13px] text-text">
                <span className="mr-2 text-[10px] text-text-muted/60">{i + 1}</span>{s}
              </li>
            ))}
          </ol>
        )}
      </Card>
      <RawJson data={data} label="raw /analyze/paragraph" />
    </div>
  )
}

function PosResult({ data }: { data: import('../lib/schemas').PosAnalysis }) {
  return (
    <div className="flex flex-col gap-4">
      <StatGrid columns={3}>
        <Metric label="Tokens" value={data.tokens.length} />
        <Metric label="Unique POS" value={new Set(data.tokens.map((t) => t.pos)).size} />
        <Metric label="Text length" value={data.text.length} />
      </StatGrid>
      <Card title="POS tokens">
        {data.tokens.length === 0 ? (
          <Empty icon={<Tags size={20} aria-hidden />} title="No tokens" hint="The POS tagger returned no tokens." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[12px]">
              <thead className="text-[10px] uppercase tracking-wide text-text-muted/70">
                <tr>
                  <th className="px-2 py-1.5">#</th>
                  <th className="px-2 py-1.5">Word</th>
                  <th className="px-2 py-1.5">POS</th>
                </tr>
              </thead>
              <tbody>
                {data.tokens.map((t, i) => (
                  <tr key={`${t.word}-${i}`} className="border-t border-border/60">
                    <td className="px-2 py-1.5 text-text-muted/60">{i + 1}</td>
                    <td className="px-2 py-1.5 font-mono text-text">{t.word}</td>
                    <td className="px-2 py-1.5">
                      <Badge variant="secondary" className="font-mono">{t.pos}</Badge>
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

function SyllableResult({ data }: { data: import('../lib/schemas').SyllableAnalysis }) {
  return (
    <div className="flex flex-col gap-4">
      <StatGrid columns={3}>
        <Metric label="Word" value={data.word || '—'} />
        <Metric label="Syllables" value={data.count} />
        <Metric label="Parts" value={data.syllables.length} />
      </StatGrid>
      <Card title="Syllabification">
        {data.syllables.length === 0 ? (
          <Empty icon={<Split size={20} aria-hidden />} title="No syllables" hint="The syllabifier returned no parts." />
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {data.syllables.map((s, i) => (
              <span key={`${s}-${i}`} className="rounded-md border border-border bg-surface-alt px-3 py-1.5 font-mono text-[14px] text-text">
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
