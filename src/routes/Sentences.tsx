/**
 * Sentences page — check Zolai sentences and translation pairs.
 *
 * POST /api/v1/sentences/check — public sentence/translation-pair check
 * (Gemini + ZVS 2018). Results stored with review_status='pending_review'.
 * No mock data.
 */

import { useState } from 'react'
import { FileText, Sparkles, AlertTriangle } from 'lucide-react'
import { useSentenceCheck } from '../features/sentences/api'
import { Card } from '../components/Card'
import { Empty } from '../components/Empty'
import { PageHeader } from '../components/PageHeader'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select'
import { Textarea } from '../components/ui/textarea'
import { Badge } from '../components/ui/badge'
import { Alert, AlertDescription, AlertTitle } from '../components/ui/alert'

export function Sentences() {
  const [zolaiText, setZolaiText] = useState('')
  const [englishText, setEnglishText] = useState('')
  const [direction, setDirection] = useState<'zo-en' | 'en-zo' | 'both'>('zo-en')
  const check = useSentenceCheck()
  const [result, setResult] = useState<{
    id: number
    zolai_text: string
    english_text: string | null
    direction: string
    zvs_compliant: boolean
    sov_valid: boolean
    gemini_verdict: string | null
    gemini_confidence: number | null
    review_status: string
    created_at: string
  } | null>(null)

  const handleCheck = async () => {
    if (!zolaiText.trim()) return
    try {
      const res = await check.mutateAsync({
        zolai_text: zolaiText,
        english_text: englishText || undefined,
        direction,
      })
      setResult({
        id: res.id,
        zolai_text: res.zolai_text,
        english_text: res.english_text ?? null,
        direction: res.direction,
        zvs_compliant: res.zvs_compliant,
        sov_valid: res.sov_valid,
        gemini_verdict: res.gemini_verdict ?? null,
        gemini_confidence: res.gemini_confidence ?? null,
        review_status: res.review_status,
        created_at: res.created_at,
      })
    } catch (err) {
      // Error handled by error boundary / toast
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Sentences"
        description="Check a Zolai sentence and optional English translation against ZVS 2018 orthography, SOV word order, and Gemini judgement."
        icon={<FileText className="size-5" aria-hidden />}
      />

      <Card>
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Zolai sentence</Label>
              <Textarea
                value={zolaiText}
                onChange={(e) => setZolaiText(e.target.value)}
                placeholder="Pasian in vantung a piangsak hi."
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label>English translation (optional)</Label>
              <Input
                value={englishText}
                onChange={(e) => setEnglishText(e.target.value)}
                placeholder="God lives in heaven."
              />
            </div>
            <div className="space-y-2">
              <Label>Direction</Label>
              <Select value={direction} onValueChange={(v) => setDirection(v as 'zo-en' | 'en-zo' | 'both')}>
                <SelectTrigger>
                  <SelectValue placeholder={direction} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="zo-en">ZO → EN</SelectItem>
                  <SelectItem value="en-zo">EN → ZO</SelectItem>
                  <SelectItem value="both">Both</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <Button
            onClick={handleCheck}
            disabled={check.isPending || !zolaiText.trim()}
            className="w-full"
          >
            {check.isPending ? 'Checking…' : 'Check sentence'}
            <Sparkles className="ml-2 size-4" aria-hidden />
          </Button>

          {result && (
            <Card className="mt-4 border-l-4 border-l-primary">
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-medium">Result</span>
                  <Badge variant={result.zvs_compliant ? 'default' : 'destructive'}>
                    {result.zvs_compliant ? 'ZVS compliant' : 'ZVS violation'}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">ZVS compliant</p>
                    <p className={result.zvs_compliant ? 'font-mono text-green-600 dark:text-green-400' : 'font-mono text-red-600 dark:text-red-400'}>
                      {result.zvs_compliant ? 'Yes' : 'No'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">SOV valid</p>
                    <p className={result.sov_valid ? 'font-mono text-green-600 dark:text-green-400' : 'font-mono text-red-600 dark:text-red-400'}>
                      {result.sov_valid ? 'Yes' : 'No'}
                    </p>
                  </div>
                </div>

                {result.gemini_verdict && (
                  <Alert className="border-border">
                    <AlertTitle>Gemini verdict</AlertTitle>
                    <AlertDescription>{result.gemini_verdict}</AlertDescription>
                  </Alert>
                )}

                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Review status</span>
                  <span className="font-mono">{result.review_status}</span>
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Confidence</span>
                  <span className="font-mono">{result.gemini_confidence?.toFixed(2) ?? '—'}</span>
                </div>
              </div>
            </Card>
          )}

          {!result && !check.isPending && (
            <Empty
              title="No check yet"
              hint="Enter a Zolai sentence above and press Check. Results are stored with review_status='pending_review' — never auto-verified."
              icon={<AlertTriangle className="size-5" aria-hidden />}
            />
          )}
        </div>
      </Card>
    </div>
  )
}
