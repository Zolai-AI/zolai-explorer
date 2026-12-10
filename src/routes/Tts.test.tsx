import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { documentedPath } from '../lib/endpoints'

const SOURCE = readFileSync(fileURLToPath(new URL('./TtsRegistry.tsx', import.meta.url)), 'utf8')

/** `Tts.tsx` with comments stripped: prose must neither fail nor satisfy a code guard. */
const CODE = SOURCE.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')

describe('TTS panel endpoint wiring', () => {
  it('calls the registry through hooks, never a path literal', () => {
    // Paths are built through the registry hooks, never hard-coded in the panel.
    expect(CODE).not.toMatch(/api(?:Get|Post|Fetch)\(['"`]\/api\/v1\//)
    // The hooks are imported from the tts feature.
    expect(CODE).toContain("from '../features/tts/api'")
    expect(CODE).toContain('useTtsVoices')
    expect(CODE).toContain('useTtsVoice')
    expect(CODE).toContain('useTtsGenerations')
  })

  it('renders the documented versioned path for voices', () => {
    expect(documentedPath('tts.voices.list')).toBe('/api/v1/tts/voices')
    expect(documentedPath('tts.voices.get', { voice_key: 'seed-1' })).toBe(
      '/api/v1/tts/voices/seed-1',
    )
    expect(documentedPath('tts.generations.list')).toBe('/api/v1/tts/generations')
  })

  it('renders honest empty states without inventing data', () => {
    expect(CODE).toContain('No voices in the registry')
    expect(CODE).toContain('No generations logged')
    // No mock or fixture fallback.
    expect(CODE).not.toMatch(/mock|fixture|sample\.json/)
  })

  it('renders member-gated copy (sign-in required, not public)', () => {
    // The panel speaks to member-gated endpoints; copy should not imply public access.
    expect(CODE).toContain('Member-gated')
  })
})
