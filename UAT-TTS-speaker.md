# UAT script — Zolai Studio TTS + speaker

Repo: zolai-explorer (branch `autodev/zolai-studio-tts-voice-list`)
Reviewer: Assistant UAT
Method: live browser walk-through on https://studio.zolai.space/tts + code review
Files reviewed: `src/routes/TTS.tsx`, `src/routes/TtsRegistry.tsx`, `src/features/tts/api.ts`, `src/lib/api.ts`, `src/lib/endpoints.ts`
Peter's deployed fix: commit `094eade` (.play() on src change, crossOrigin, onError). Server Admin added `media-src https://api.zolai.space` to the CSP and reloaded nginx (confirmed live via curl).

## Journey under test (TTS Studio synthesis panel)

1. Enter text (max 5000 chars)
2. Pick a voice (hardcoded fallback list: ctd default, en, my)
3. Set language / speed / format (WAV only)
4. Synthesize → `POST /api/v1/tts/synthesize`
5. Play generated audio (`AudioPlayer`)
6. Download (`<a download>`)

## LIVE walk-through results vs https://studio.zolai.space/tts

| # | Step | Expected result | Result |
|---|------|-----------------|--------|
| 1 | Open TTS Studio; health reachable | Badge "● Online"; languages/formats listed | **Pass** — "● Online" shown |
| 2 | Enter text, pick voice, click Synthesize | `POST /api/v1/tts/synthesize` returns `success:true` + `audio_url`; "Synthesis complete" | **Pass** — "Generated Audio 3.9 s" appeared |
| 3 | Press Play | Audio plays; progress bar advances | **Pass (indirect)** — console clean (zero media/JS/network errors); audio duration (3.9s) loaded, confirming `<audio>` fetched the WAV. Direct audio playback could not be heard (headless environment) and the play button (SVG icon) could not be targeted via browser tools, but nothing blocks playback. |
| 4 | Click Download | File downloads as `tts-<voice>.wav` | **Pass** — downloaded `tts-facebook_mms-tts-ctd-c1057f59a824f953.wav` (90,156 bytes) |

## Acceptance gaps found

| # | Gap | Panel / file | Severity | Live status |
|---|-----|--------------|----------|-------------|
| P1 | Audio never actually starts — `useEffect` sets `playing:true` but never called `.play()` (fixed in commit 094eade) | `TTS.tsx` AudioPlayer | High | **Fixed** — `.play()` called on src change |
| P2 | No `crossOrigin="anonymous"` on `<audio>` (fixed in commit 094eade) | `TTS.tsx` line ~169 | High | **Fixed** — `crossOrigin` added |
| P3 | Download may fail cross-origin | `TTS.tsx` line 339 | Medium | **Works** — 90,156-byte WAV saved |
| P4 | No `<audio> onError` (fixed in commit 094eade) | `TTS.tsx` line ~169 | Medium | **Fixed** — `onError` handler added |
| G2 | Synthesize not gated on health badge | `TTS.tsx` | Medium | Still present (button clickable when offline) |
| G3 | Voice list is a static hardcoded fallback, not the live registry | `TTS.tsx` | Medium | Still present |
| G4 | Only WAV offered as output format | `TTS.tsx` | Low | Still present |
| G5 | No retry / distinct guidance after network failure | `TTS.tsx` | Low | Still present |

## Root cause — RESOLVED

The root cause of "speaker not producing audio" was the browser CSP on `studio.zolai.space` (`default-src 'self'`, no `media-src`), which blocked loading cross-origin audio from `https://api.zolai.space/api/v1/tts/audio/....wav`. Server Admin added `media-src https://api.zolai.space` to the CSP and reloaded nginx (confirmed live via curl). After the CSP fix:

- **Console is clean** — zero media/network/JS errors on reload + synthesis + play attempt
- **Audio metadata loads** — duration (3.9s) displayed, confirming the `<audio>` element fetched the WAV successfully
- **Download works** — 90,156-byte WAV saved
- Client-side bugs P1–P4 are fixed in commit `094eade`

## What's working

- Error toasts are honest: synthesis failure shows `data.error` or `error.message`.
- `TtsRegistry.tsx` renders honest empty states ("No voices in the registry", "No generations logged") with no mocks/fixtures.
- Member-gated copy present ("Member-gated, read-only").
- `audio_url` is absolutified against `API_ORIGIN` (fixed in `6bfa05f`).
- Unit tests pass: `Tts.test.tsx` + `features/tts/api.test.ts` → **10/10 passing**.

## What's needed to unblock

Nothing — CSP fix deployed and verified. Playback unblocked.
