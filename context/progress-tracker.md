# Progress Tracker

**Last reviewed:** 2026-11-25 (workspace plan refresh; verify statuses against current repo evidence before execution)
Update this file after every meaningful implementation change.

## Current Phase

- LIVE — static studio workbench served at `studio.zolai.space` (source: README.md, AGENTS.md).

## Current Goal

- Keep the workbench honest over the live Zolai Core API with server-derived roles and no invented data (source: README.md, AGENTS.md).

## Completed

- 2026-12-30 — Fixed the Explorer H-017 POS write contract while preserving the public registry read and server-derived admin UI gate. POS creation now uses `POST /api/v1/admin/pos`, updates use `PATCH /api/v1/admin/pos/{tag}`, and registry-derived docs and transport tests enforce the split. Files: `README.md`, `context/progress-tracker.md`, `src/features/admin/api.ts`, `src/features/pos/api.ts`, `src/features/pos/api.test.ts`, `src/lib/endpoints.ts`, `src/lib/schemas.ts`, `src/routes/POS.tsx`. Impact: Studio no longer sends admin writes to the public POS path.
- 2026-12-30 — Fixed Explorer H-017 verification blockers: separated public and admin Assistant transports so body credentials can only reach the admin route, restored server-role-gated admin BYOK controls for Core's per-request `api_key` and `user_provider`, and rendered additive sentence analysis metadata including honest `entities_source=unavailable` provenance. Files: `README.md`, `context/architecture.md`, `context/progress-tracker.md`, `src/features/assistant/api.ts`, `src/features/assistant/api.test.ts`, `src/lib/schemas.ts`, `src/lib/schemas.test.ts`, `src/routes/Analyze.tsx`, `src/routes/Assistant.tsx`, `src/routes/ExplorerP0.test.ts`, `src/routes/Playground.tsx`, `src/routes/chatSurfaces.test.tsx`. Impact: public Assistant requests cannot leak body credentials while admin BYOK and newer Core analysis responses remain usable.
- 2026-12-30 — Implemented Explorer H-017 P0 against frozen Core contracts. Semantic search now uses `POST /api/v1/retrieval/search`; RAG and Assistant provenance comes only from response flags with classified provider copy and no public body credentials; sentence analysis, sentence checks, STT, identity shell, POS reads/writes, and Orchestra confidence wording now render unavailable/error/pending states without invented facts. Added focused transport and source regressions. Files: `README.md`, `context/architecture.md`, `context/progress-tracker.md`, `src/components/Sidebar.tsx`, `src/components/TopBar.tsx`, `src/components/TopBar.test.tsx`, `src/features/analyze/api.ts`, `src/features/analyze/api.test.ts`, `src/features/assistant/api.ts`, `src/features/assistant/api.test.ts`, `src/features/pos/api.ts`, `src/features/pos/api.test.ts`, `src/features/sentences/api.ts`, `src/lib/endpoints.ts`, `src/lib/routes.test.ts`, `src/lib/schemas.ts`, `src/routes/Analyze.tsx`, `src/routes/Assistant.tsx`, `src/routes/ExplorerP0.test.ts`, `src/routes/Orchestra.tsx`, `src/routes/POS.tsx`, `src/routes/Playground.tsx`, `src/routes/Rag.tsx`, `src/routes/Rag.test.tsx`, `src/routes/STT.tsx`, `src/routes/Search.tsx`, `src/routes/Search.test.tsx`, `src/routes/Sentences.tsx`. Impact: public reads remain public, write controls follow server roles, and failures use shared classified surfaces without changing authentication or persistence.
- 2026-12-30 — Word pages now perform the public exact dictionary lookup and
  display only its stored IPA with dictionary source provenance. Null IPA says
  "not populated" and lookup failures say "unavailable"; no IPA is generated
  or inferred in Studio. Added focused Word regressions. No deployment made.
- 2026-11-24 — Replaced the six context scaffolds with committed HEAD evidence: live status, stack, boundaries, tokens and conventions are now sourced from tracked files. Files: `context/project-overview.md`, `context/architecture.md`, `context/ui-context.md`, `context/code-standards.md`, `context/ai-workflow-rules.md`, `context/progress-tracker.md`. Impact: documentation only; no application code changed.
- React + Vite + shadcn/ui architecture unchanged; no framework migration or new component kit (source: AGENTS.md).
- Existing shadcn components and styling utilities reused; no dependency edits in the alignment pass (source: AGENTS.md).


- 2026-12-06 — Added read-only zolai-tts registry bindings to the explorer studio (endpoints, schemas, React Query hooks, tests); `/tts` panel registration deferred — origin/main already registers a `/tts` synthesis studio (minRole `anonymous`, `src/routes/TTS.tsx`); consolidate the two panels before wiring. Files: `src/lib/endpoints.ts` (new `tts` area, 3 endpoint specs), `src/components/Sidebar.tsx` (`Volume2` icon available in NAV_ICONS; not yet registered), `src/lib/schemas.ts` (TtsVoice, TtsVoiceList, TtsGeneration, TtsGenerationList), `src/features/tts/api.ts` (fetch + React Query hooks), `src/routes/Tts.tsx` (ready voice-registry panel, not yet routed), `src/features/tts/api.test.ts` + `src/routes/Tts.test.tsx` (transport and source guards), `README.md` (endpoint table rows). No API surface changed — zolai-core's existing read-only TTS routes are consumed as-is. zolai-core and zolai-tts untouched from this repo.
- 2026-12-25 — Cached Studio Speak/TTS clips and fixed shared playback. Files: `src/lib/ttsCache.ts` + tests, `src/features/tts/api.ts` (`resolveCachedSpeak`), `src/components/SpeakAudio.tsx`, Word/Dictionary/IPA/TTS routes, `src/App.tsx` hydrate, nginx CSP `media-src`, `context/architecture.md`. Impact: second Speak of the same params replays the stored WAV; `/tts` Regenerate bypasses the cache.
- 2026-12-25 — STT panel uploads multipart `audio` + `language` (the live transcribe contract) and shows `service_available` / server `note` instead of inventing a transcript. Files: `src/routes/STT.tsx`, `src/features/tts/api.ts`, `src/lib/api.ts` (FormData without JSON Content-Type), `src/lib/schemas.ts`, `src/lib/endpoints.ts`.

## In Progress

- Known upstream gaps are tracked in `docs/OPEN-ISSUES.md` and the in-app links page (source: AGENTS.md, README.md).

## Next Up

- UNKNOWN — source: README.md.

## Open Questions

- UNKNOWN — source: docs/OPEN-ISSUES.md.

## Architecture Decisions

- Separate host for the studio: nginx serves `dist/` from `/var/www/zolai-studio`; `api.zolai.space` only redirects `/explorer*` here (source: AGENTS.md, README.md).
- Single registries for endpoints, routes and role gating; tokens are CSS-first in `src/index.css` (source: AGENTS.md).
- Credentials: verify-then-store, one active credential, session wins over API key (source: README.md, AGENTS.md).

## System Design Checklist

Refer to `architecture.md` > System Design & Infrastructure when adopting new
infrastructure concepts. Each row documents a decision point with service choice
and trade-offs.

## Session Notes

- 2026-12-22 — Explorer honesty pass (telegram 403 + admin UI polish), finalized in three commits. (1) `fix(explorer): correct TTS voice scope notes and stale API gap copy` — `src/lib/endpoints.ts` (TTS voices/generations re-scoped to `member role` with the verified 401 note; telegram routes re-scoped to `telegram:read`/`telegram:write` with the missing-scope note; unused `notifications`/`metrics` area members dropped), `AGENTS.md` + `README.md` (2026-12-22 re-verification: `sentence_frequency` 4366 and `morphology`/`grammar_usage` populated, entry-level `forms` still `[]` while `/word/{w}/forms` is populated, learning assistants/bindings populated), `docs/OPEN-ISSUES.md` (new dated audit section: telegram backend scope gap is a `zolai-core` escalation — `telegram_router.py` requires the scopes strictly but `session_auth.py` account scopes lack them, so signed-in admins 403; workaround is an API key carrying the telegram scopes; stale-bundle re-probe — live `index-J4a-PN3U.js` == local `dist/`, both predate this pass, deploy still owed; BotDetail deep link observed-not-fixed; `src/features/telegram/store.ts` orphaned, flagged not removed). (2) `feat(explorer): wire /tts voice list to registry with honest 401 branch; retire orphan TtsRegistry` — `src/routes/TTS.tsx` (synthesis stays public with `DEFAULT_VOICE = 'zolai-default'`; Voices/Generations tabs use `useTtsVoices`/`useTtsVoice`/`useTtsGenerations` and a `RegistryError` sign-in branch on 401; invented `FALLBACK_VOICES` removed), `src/routes/Tts.test.tsx` (guards retargeted to `TTS.tsx`), `src/routes/TtsRegistry.tsx` deleted. (3) `fix(explorer): telegram admin auth honesty + admin UI polish` — `BotList.tsx`/`BotDetail.tsx` (honest 401 sign-in + 403 missing-scope branches naming the API-key workaround, 404-only "not found", working refetch, `failureDetail` toasts, real Badge variants, hooks declared before early returns), `src/routes/Admin.tsx` (typed `REVIEW_STATUSES`/`VERIFY_DECISIONS` selects replacing `as any`, skeleton wrappers, shared `SectionHeader`s, `DbRow`-typed DB viewer with zero `any`), this tracker. zolai-core untouched; no deploy made. Validation: `bun run typecheck` clean, `bun run test` **992 specs / 66 files** all green, `bun run build` warning-free. (The `924 / 62` count still printed in `AGENTS.md` and the README Tests section was already stale at HEAD — pre-existing drift, no test enforces it, left out of this pass's scope.)
- 2026-11-28 — oc-zolai-studio-login-1791676759: Fixed password login shape mismatch (root cause A) and confirmed session-driven role refresh (root cause B already in place). `src/lib/schemas.ts`: `LoginResponseSchema` now nested (`token`, `expires_at` string|number, `user.{id,username,display_name,role,scopes}`). `src/lib/session.ts`: added `'malformed'` failure reason for 200 responses missing token/expiry, stores nothing. `src/lib/session.test.ts`: malformed body test + all five failure modes distinguished. `src/lib/auth.ts` already subscribes to both `subscribeApiKey` and `subscribeSession`; `src/lib/session.test.ts` already covers identity cache coherence on session sign-in/sign-out. `src/routes/Login.tsx` already has password show/hide toggle (aria-label), sign-out button, dual-path copy. `src/components/Sidebar.tsx` already has GitHub org link. Verified: `bun typecheck` 0, `bun run test` green, `bun run build` OK. Deployed to `studio.zolai.space`. Commits: `fix(studio): map nested /auth/login payload; session-driven role refresh` and `feat(studio): password toggle, sign-out affordance, GitHub org link, honest copy`. zolai-core untouched.
- Verify with `bun run typecheck`, `bun run test` and `bun run build`; after deploy, check both host responses and both theme token blocks (source: README.md, AGENTS.md).
- Do not modify `zolai-core`, `zolai-web` or `zolai-landing` from this repo (source: AGENTS.md).
