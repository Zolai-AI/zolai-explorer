import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

function source(name: string): string {
  return readFileSync(fileURLToPath(new URL(`./${name}.tsx`, import.meta.url)), 'utf8')
}

describe('Explorer P0 honesty guards', () => {
  it('keeps STT unavailable, available-empty, and result notes distinct', () => {
    const code = source('STT')
    expect(code).toContain('serviceAvailable && langOptions.length === 0')
    expect(code).toContain('disabled={transcribe.isPending || !canSubmit}')
    expect(code).toContain('result.service_available && result.note')
  })

  it('shows sentence mutation and list failures without clearing prior success', () => {
    const code = source('Sentences')
    expect(code).toContain('check.isError && <ErrorState')
    expect(code).toContain('list.isError ?')
    expect(code).not.toContain('setResult(null)')
    expect(code).toContain('Model judgement unavailable')
  })

  it('keeps Assistant BYOK controls behind the server-role admin gate', () => {
    const code = source('Assistant')
    expect(code).toContain("return can(role, 'admin') && mode === 'admin'")
    expect(code).toContain('canUseAdminAssistantCredentials(role, activeMode)')
    expect(code).toContain('id="assistant-admin-api-key"')
    expect(code).toContain('id="assistant-admin-user-provider"')
    expect(code).toContain("mode: 'public', selection, extras")
    expect(code).not.toContain("mode: 'public', selection, extras, credentials")
  })

  it('labels orchestra confidence as a reported or configured heuristic', () => {
    const code = source('Orchestra')
    expect(code).toContain('Reported confidence heuristic')
    expect(code).toContain('configured confidence heuristic threshold')
    expect(code).not.toMatch(/confidence[^\n]*(?:verified|correctness|passed)/i)
  })
})
