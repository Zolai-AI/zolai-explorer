# Orchestra plan — cache Speak clips and play them correctly

## Goal
Make Studio Speak/Play start the correct clip on first click, and persist each synthesized clip so a later Speak with the same params replays stored audio instead of POSTing `/tts/synthesize` again.

## Context alignment
- Explorer-only. API shapes stay as returned; cache stores previously received WAVs, never invented audio.
- Paths stay in `src/lib/endpoints.ts`. Blob GET of a synthesis `audio_url` belongs in a transport (`fetchAudioBlob` already exists in `src/features/tts/api.ts`).
- Build on uncommitted Speak/TTS/STT work (`SpeakAudio.tsx`, `ttsAudio.ts`, Word/Dictionary/IPA/TTS/STT). Do not revert Hint or other in-flight UI.
- `context/architecture.md` currently lists only credential browser storage; adding IndexedDB TTS clips is an explicit storage-model update.
- Do not modify `zolai-core` unless a later verify proves client cache cannot play after reload.
- User rule: do **not** commit unless asked.

## Approach
1. User asked to play correctly and stop regenerating existing clips. Forced regenerate is only required on `/tts`.
2. Replace the per-panel “replay only while this route still holds `audioSrc`” shortcut as the sole cache; keep uncommitted playback work.
3. One cache module + one resolve helper used by Word, Dictionary, IPA, and TTS.
4. Memory-hydrate on load so a cache-hit Speak click can `play()` in the same user gesture.
5. Unit-test key + lookup only; no cache daemon.

### Playback bugs to fix in shared `useSpeakPlayback` / `SpeakAudio`
- `play()` currently returns when `!el.src`.
- Replay does not restart from 0 unless ended/playing.
- `audioSrc` is assigned both as a React prop and in an effect.
- Word/IPA clear the only copy of the clip on text change.
- Dictionary regenerates whenever `speakingKey` changes.
- Shared `<audio>` has no `crossOrigin`.
- After async synthesize, autoplay may still fail — keep Replay as the honest fallback.
- Cache-hit Speak must call `play()` from the click path.

### Cache
- **Key:** `normalize(text) + voice + language + speed + format`. Trim text; canonicalize voice/language/format case; stringify speed stably. Same params share one clip across routes.
- **Store:** in-memory Map of object URLs for sync hits; IndexedDB for blobs + original `audio_url` so reload and a later server WAV delete still play. If IDB is missing (Vitest `node`), fall back to memory. Blob fetch uses existing transport, never component `fetch`.
- **Speak click:** memory/IDB hit → attach stored blob URL and play; URL-only hit whose GET 404s → drop entry, synthesize, store, play; miss → `speakWord` / synthesize, GET the WAV, store blob+URL, play. If blob fetch fails (CORS), keep the remote URL and still cache that URL. Switching words attaches that word’s clip. Replay seeks to 0.
- **TTS page:** Synthesize reuses cache for the same params; add an explicit **Regenerate** that bypasses cache. Text/speed/format/language change is a new key.
- **STT:** keeps Play-transcript only when the server returns `audio_url`; it gets the shared playback fix, not TTS synthesis.
- **CSP:** blob playback is blocked on production unless `media-src` includes `blob:` (and API origin / `'self'` for remote URLs). Repo nginx CSP still has no `media-src` (falls back to `default-src 'self'`). Update all three CSP copies in `deploy/nginx/zolai-explorer.conf` to `media-src 'self' blob: https://api.zolai.space` and pin `media-src` in `src/lib/csp.test.ts`. Local `http://localhost:8000/` is the verify host; do not kill `:5173` or `:5174`.
- **Deferred:** core skip-MMS when hashed WAV exists; STT transcript re-speak via TTS; LRU UI.

## Files to touch
- `src/lib/ttsCache.ts` * — key, lookup/put/invalidate, memory + IndexedDB, injectable store
- `src/lib/ttsCache.test.ts` * — key normalization, hit/miss, 404 invalidation; no live API
- `src/features/tts/api.ts` — export `resolveCachedSpeak` (or keep it next to cache) using `speakWord` + `fetchAudioBlob`; GET 404 → miss
- `src/features/tts/api.test.ts` — stubbed fetch: cache hit skips POST; 404 falls back to synthesize
- `src/features/word/api.ts` — Speak transport can stay; cache sits in front of it
- `src/components/SpeakAudio.tsx` — Replay from 0; set src then play; `crossOrigin`; `attachAndPlay` usable from click
- `src/routes/Word.tsx`, `src/routes/Dictionary.tsx`, `src/routes/IPA.tsx` — cache-aware Speak; clear UI on text change without dropping the store
- `src/routes/TTS.tsx` — cache on Synthesize; Regenerate bypass; blob/object URL for player + download
- `src/routes/STT.tsx` — playback-hook fix only
- `src/App.tsx` or shell — hydrate cache into memory on load
- `deploy/nginx/zolai-explorer.conf`, `src/lib/csp.test.ts` — `media-src 'self' blob: https://api.zolai.space`
- `context/architecture.md`, `context/progress-tracker.md` — storage + dated entry
- `src/lib/ttsAudio.ts` / `.test.ts` — only if blob vs remote URL needs a tiny helper; keep `playableAudioUrl`
- `src/routes/Tts.test.tsx` — still no path literals; update if TTS.tsx import shape changes

## Git commit strategy
- Do not commit unless asked.
- Suggested later message only: `fix(studio): cache TTS clips and replay Speak without resynthesizing`

## Risks / open questions
- First Speak after reload is async IDB + blob; hydrate-on-load should make the click sync when the clip was stored earlier. If play is still blocked, Replay must work.
- Production CSP on the live vhost may differ from the repo conf; blob play on `studio.zolai.space` needs a matching nginx reload after deploy. Do not deploy in this loop unless asked.
- IndexedDB quota: on failure, keep URL cache and regenerate on 404 rather than inventing audio.
- `Tts.test.tsx` source guards must still see registry hooks and no path literals.
- `fetchAudioBlob` is a raw `fetch` inside a transport module — allowed.

## Done when
- Unit tests: identical normalized params → same key; different voice/language/speed/format → different keys; lookup hit returns stored clip; missing/404 URL is a miss.
- `bun run typecheck`, `bun run test`, `bun run build` pass.
- On `http://localhost:8000/`: first Speak synthesizes and plays; second Speak of the same text plays immediately with no second `POST /api/v1/tts/synthesize`; leave and return to the word and Speak still reuses cache; Dictionary row A then row B plays B, then A replays A; Replay starts at 0.
- `/tts`: same params reuse cache; Regenerate POSTs again; changed speed/text is a new clip.
- Cached blob still plays after reload even if the remote WAV URL 404s; a dead URL with no blob regenerates and replaces the entry.

PLAN_READY
