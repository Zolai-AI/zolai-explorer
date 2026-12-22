# AGENTS.md — Zolai Explorer

Working rules for this repo. Read this before changing code.

## What this is

A **read-mostly studio** over the deployed Zolai Core API. It ships a static Vite bundle that nginx
serves from disk on its own host at `https://studio.zolai.space/`. There is no backend of our own —
every piece of data comes from `https://api.zolai.space` at runtime, cross-origin.

Almost everything is read-only. The **exceptions are role-gated writes** that proxy a server-side
permission, never a UI-invented one: provider settings (`/admin/ai-providers`, admin +
`settings:write`), agent runs and feedback (`/agent/runs`, member+ + `agent:run`), and assistant
chat. The role always comes from the server's `GET /auth/me` — see `src/lib/auth.ts` — and a route
below its minimum renders a **prompt** via `RequireRole`, never a 404 and never a guess.

**Never invent data.** If the API does not return a field, the UI says so. There is no mock layer
and no fixture fallback in the app code (test payloads live only in `*.test.ts`, and they are
verbatim captures from the live API).

## Non-negotiables

1. **Never commit an API key.** The key lives in `localStorage` (`zolai.apiKey`) and is sent only as
   the `X-API-Key` header. No key in any tracked file, no key in a URL or query string, no `console`
   output of the key, no key in `.env.example`. If you add a credential-shaped string, it must be a
   placeholder. **Sign-in is verify-then-store** (`src/lib/session.ts`): the API key path probes
   `/auth/me` with `apiFetch(..., { apiKey })` and persists only when the server recognises the key —
   including from the key dialog, which must route through `signIn` rather than write `setApiKey`
   itself. The username/password path calls `POST /auth/login` and stores the returned session token in
   `sessionStorage` (`zolai.session`), sent as `Authorization: Bearer`. `/auth/me` is public and
   never 401s, so "200 with no `key_prefix`" means *rejected* — never store that. **Exactly one
   credential is sent** (`src/lib/credentials.ts`: session wins, else key, never both), so each
   sign-in path ends the other — password sign-in clears the key, key sign-in ends the session;
   a path that stored its credential without ending the other left it *inert*. Accounts are real
   (an admin creates the username) but identity is still derived from what the server recognises,
   never from what `localStorage` holds.
   **Sign-in must also stay *discoverable* from the top bar, the sidebar footer and ⌘K, for every
   role** (`src/lib/signIn.ts` + `specOf('login')`) — including the sign-*out* half, the only way an
   identified user drops a key. That was a real founder-facing defect: `nav: false` removed `/login`
   from the sidebar *and* ⌘K, so landing on `/` showed no way in at all. Keep the two failure modes
   apart too — a credential the API **refused** versus an API that **never answered**
   (`verifyFailureNotice`, `passwordVerifyFailureNotice`) — never a generic "login failed".
2. **A minted plaintext key is shown once and dropped — every minting path, both an end and a
   dismiss.** `POST /admin/api-keys` (and `rotate`) are the only responses that carry a secret. They
   are therefore plain transports, **not** React Query mutations, so nothing parks a secret in the
   mutation cache: keep it in the dialog's local state, show it, and clear it on close. Rotate has no
   dialog to close, so its inline banner carries an explicit **Dismiss** that drops the value —
   a secret left on screen with no way to remove it is a finding, not a style question. Applies to
   any new minting path you add. The stored key is only ever displayed masked.
3. **Do not modify `zolai-core`, `zolai-web` or `zolai-landing`.** This repo is a separate git repo
   inside the workspace; the root `AGENTS.md` forbids cross-repo drift.
4. **Do not change the API surface to suit the UI.** Endpoint shapes are fixed by the deployed
   server. If a field is missing or empty, render an honest empty state.
5. **The studio lives on its own host.** `vite.config.ts` has `base: '/'`, nginx serves
   `/var/www/zolai-studio` under `server_name studio.zolai.space`, and `api.zolai.space` only
   301-redirects `/explorer*` here. Never re-embed the SPA in the API vhost, never change
   `location /` there (it proxies to `127.0.0.1:8001`), and never put a key in `.env.production` —
   it is committed and inlined into the public bundle.
6. **Keep `/health` outside `/api/v1`.** It is public and key-free; the shell and dashboard must
   render with no key at all. `API_ORIGIN` + `/health` is what makes that work cross-origin — never
   build it as `API_BASE + '/health'`.

## Honesty rules (this is the whole point of the app)

- `/rag` **writes its answer with the resolved provider, and says which**. `context` and
  `citations` are real corpus rows; `answer` is now written by the provider the request resolves —
  the same path the assistant uses — and the response states `generated`, `retrieval_only`,
  `provider`, `model` and `provider_error`. **Never infer provenance by pattern-matching the
  prose**: title the panel from those flags alone, so an answer is either *"Answer"* (with the
  `provider · model` that wrote it) or *"Evidence only — no model wrote this answer"*. A request may
  override `provider` / `model`, but never send a `user_provider` — the client does not name a
  vendor. On a deployment where no key resolves (see `docs/OPEN-ISSUES.md`) every answer is honest
  retrieved evidence, and the UI must say so rather than fail silently.
- `/rag` **ignores `limit`**: verified live, `limit` 3 and `limit` 5 both return `retrieved_count:
  10`. Do not offer a limit control that changes nothing — state the fixed size.
- `/analyze/sentence` returns empty `pos`, `grammar`, `entities`. Render tokens; label the rest.
- `sentence_frequency` is populated for observed words (re-verified 2026-12-22: `/word/pasian` →
  4366); the panel still renders `—` for a `0`/absent count, because a 0 cannot be told apart from
  "not counted".
- The entry-level `forms` field is still empty (re-verified 2026-12-22); `morphology` and
  `grammar_usage` are now populated (e.g. `/word/pasian` → 8 morphology entries). Whichever of the
  three comes back empty collapses to a *Not populated* `Empty` that names the endpoint it came
  from, never a blank or half-rendered panel.
- **Bars start at zero.** Width = `value / largest` (`zeroBasedBarPercent`), with the number and its
  share of the total printed beside it. No 1% floor, no min/max scaling, and row indexes start at
  `0` (`rowIndexLabel`) — a value that reads as "0" because of a scale choice is a lie.
- `/review/stats` is **not available** on the versioned API (`/api/v1/review/stats` answers
  `404 {"detail":"Not found"}`; the unversioned path 422s because `/review/{item_id}` matches
  `stats`). Never render a review count as if it were real; link the server-rendered `/review/` queue
  and say that its stats sub-path does not work.
- **`retrieval_only: true` on `/assistant/chat` means no model ran.** Title it
  "Retrieval (no model)" and badge it `retrieval_only` — never "generated" or "AI answer". The
  provider/model line only renders when a model actually answered.
- **Provider secrets are write-only.** The catalog row carries a mask (`ref_masked`); render the
  mask and `configured`, never echo a pasted value back into state, the URL, or a toast.
- **Agent phases render exactly what the server recorded.** `ok` / `failed` / `skipped` / absent —
  an unreached phase is "pending", not "failed". Learn (`score >= 1`) queues hypothesis
  candidates only; never claim it wrote a canonical table.

If any of these change upstream, update the gap list in `src/routes/Links.tsx` **and** the matching
panel in the same commit.

## Conventions

- **bun, always.** `bun install`, `bun run build`, `bun run test`. Never npm/yarn.
- **Pinned exact versions** in `package.json`. TypeScript stays on `~5.9.3` — 7.x is published but
  the Vite/vitest type tooling has not caught up. Do not "helpfully" bump it.
- **Tailwind 4** via `@tailwindcss/vite`. No `tailwind.config.js`, no PostCSS config, no CSS modules.
  The token layer is CSS-first: `@theme inline`, `@custom-variant dark`, `:root` / `.dark` blocks in
  `src/index.css`.
- **UI kit is shadcn/ui** (`components.json` committed, style `radix-nova`, aliases `@/` → `src/`).
  Primitives live in `src/components/ui/` and are **vendored copies** — the CLI writes them in and
  you own them afterwards. Add new ones with `bunx shadcn@latest add -y -o <component>`; never
  hand-write a primitive or fork one under a new name. App-level composition belongs in
  `src/components/` (`Card`, `DataTable`, `Empty`, …) built *from* the primitives.
- **Shared composition lives in six components** — reuse them instead of re-spelling markup:
  `Notice` (one tone map for info/warning/danger/success boxes, built on `<Alert>`), `PageHeader`
  (the page's single `<h1>` in the heading face, plus description/actions), `StatGrid`
  (responsive tile grid, base `grid-cols-2`), `MetaList` (`<dl>` that renders `—` for nullish
  values), `DataFreshness` (`fetched 4 min ago · Refresh` over `query.dataUpdatedAt` — say
  **fetched**, never "updated"/"synced"/"current", and `not fetched yet` with no digit in it),
  `CopyValue` (clipboard affordance whose toast builders take a **label and no value**, so nothing
  copied can ever be echoed into a toast; no `execCommand` fallback — a hidden node holding a
  minted secret is forbidden here). A seventh — `ErrorState`/`ErrorPanel` — owns error copy and tone.
- **Tokens before literals.** `src/index.css` carries `--font-heading` (Cormorant Garamond,
  self-hosted via `@fontsource-variable/cormorant-garamond` — the org display face; use the
  `cn-font-heading` utility, never a font literal in markup), an elevation scale
  (`shadow-card`/`shadow-popover`/`shadow-modal` from `--elevation-*`, theme-aware — no static
  `shadow-md`/`shadow-lg` on overlays), and a destructive surface pair (`--destructive-surface` /
  `--destructive-border`, what the `destructive` alert variant and error boxes draw with). The
  vendored `button.tsx` deviates from upstream: `max-lg:min-h-10` on the text sizes gives every
  control a 40px touch target below `lg` — `shadcn add button` overwrites this; re-apply it.
- **Theme is class-based.** `.dark` on `<html>`, preference `system | light | dark` persisted under
  `zolai.theme`. Resolution logic is pure in `src/lib/theme.ts` (unit tested); the **blocking script
  in `index.html` must stay in sync with it** — it is what prevents a flash of the wrong theme.
- **Mobile-first.** Base classes are the small-screen layout; scale up with `sm:` / `md:` / `lg:`.
  Navigation is a `<Sheet>` drawer below `lg` and a persistent sidebar from `lg`. Interactive
  controls carry `max-lg:h-10`/`max-lg:h-11` for a 40px+ touch target. Tables must stay usable at
  375px: use `hideBelow` column priority plus the scrolling container, never a fixed layout. **A column
  that is off-screen at this width must be announced** — `DataTable` renders `hiddenColumnsAt` in its footer
  from the same `HIDE_BELOW_QUERY` media queries, so a bespoke `hideBelow` that no marker names is a bug
  (candidate #9 in `docs/OPEN-ISSUES.md`). Prefer the shared tiers over an ad-hoc breakpoint.
- **The endpoint table has exactly one source of truth: `src/lib/endpoints.ts`.** It holds method,
  path template, required scope, `limit` placement/cap and the honest note per route. Transports
  call `endpointPath(id, params)` / `queryLimitPath(id, params, limit)`; **never write a path
  literal** in a feature file. `/links`, the README API table and the known-gap copy all render from
  those records, and `src/lib/endpoints.test.ts` fails if a literal reappears, if a record is never
  used, or if the README drifts. There is no `page_size` in this API — `limit` is the only name, and
  it travels in the query string on GET routes and in the JSON body on the POST search/RAG routes.
- **One TanStack Query hook per endpoint** in `src/features/<area>/api.ts`. `GET`s are queries;
  the `POST` endpoints (`/analyze/*`, `/search`, `/rag`) are mutations — they run on demand, not on
  mount. Each hook is a thin wrapper over an **exported plain async transport** (`fetchAiProviders`,
  `postAssistantChat`, …) so node-env tests can assert method/path/body with a stubbed `fetch`.
- **The route list has exactly one source of truth: `src/lib/routes.ts`.** The router
  (`App.tsx`, `PAGES` keyed by `RoutePath`), the sidebar (`NAV_ROUTES` + the `NAV_ICONS` map),
  the command palette (`ROUTE_COMMANDS`, ids `nav-{id}`) and every role gate read it. Add a route by
  adding a registry record — never by hand-editing a nav list, and never by adding a `<Route>` that
  no nav entry points at. Deep links with a path parameter go in `PARAM_VARIANTS` with the registry
  path they belong to.
- **Sign-in surfaces are registry-driven too.** `src/lib/signIn.ts` owns the pure model
  (`signInSurfaces`, `signInEntry`, `signInFooterEntry`, `identitySummary`) and the registry owns
  membership: `palette: true` is what puts a `nav: false` record in ⌘K (`PALETTE_ROUTES`,
  `inPalette`), and `minRole: 'anonymous'` is what lets the sidebar footer offer sign-in at all. A
  shell surface reads the record (`specOf('login')`, `pathOf` / `signInPath`) and must **not** re-filter
  the sign-in entry through `can()` — that filter hides `/agent` and `/settings`, and hiding the way to
  sign in with it is the chicken-and-egg trap. `routes.test.ts` reads `TopBar.tsx`, `Sidebar.tsx`,
  `CommandPalette.tsx` and `commands.ts` as source and fails when a surface stops rendering it.
- **In-app destinations are read from that registry too.** `pathOf('settings')`,
  `collectionPath(label)`, `signInPath(from)`, `wordPath(headword)`, `DASHBOARD_PATH` and
  `LOGIN_PATH` — **never a path literal**. `routes.test.ts` scans `src/routes`, `src/components` and
  `src/features` and fails on any `to=` / `to:` / `href=` / `navigate(` bound to a hand-written
  `'/settings'` (the router is covered as well: `PAGES` keys are asserted equal to the registry paths,
  and the rest of the file is scanned with that map removed). `/api/v1` literals belong to
  `endpoints.ts` instead and are guarded by `endpoints.test.ts`.
- **Keep `limitMax` honest about which cap it is.** On the `GET /word/*` routes it is the server cap
  (`Query(le=…)`) — a bigger value 422s. On the body-limit routes (`POST /search`, `POST /rag`) the
  server has **no** bound (`SearchRequest.limit` / `RAGRequest.limit` are plain pydantic fields in
  `zolai-core/zolai/api/rag_router.py`), so the value there is a deliberate **client** clamp. Never
  describe those two as server-enforced.
- **Role gating has exactly one source of truth: the server.** `src/lib/auth.ts` reads `GET
  /auth/me` and exports `useRole()` (reactive) plus pure `rankOf`/`can`/`roleBadge`. Route access
  goes through `<RequireRole minimum={gateMinimum(spec)}>` — the minimum comes from the route
  registry, never a literal in `App.tsx` (`routes.test.ts` fails the build if one appears); the
  sidebar (`NAV_ITEMS.minRole`, mapped from `NAV_ROUTES`) and command palette (`filterCommands`)
  filter with the same `can()`. Never derive a role from the stored key, and never gate only in the
  UI — the server still enforces it and an honest 401/403 must surface.
- **Server-side limits, not client-side pagination.** The word sub-resources take `limit` (1–100,
  evidence 1–200); the footers say `showing N rows (limit L)` and warn when `N === L`, because these
  endpoints return bare arrays with no server total. A "of N rows" total over fetched rows is a lie —
  do not reintroduce one. The one permitted second axis is paging **what was already fetched**:
  a table may split those rows across pages, and then it must say so
  (`showing 20 of 50 rows fetched (limit 50)` — `shown` vs `fetched`, never a bare "of N rows").
  Where such a table offers its own page sizes, they are the **same numbers** the server accepts as
  `limit` and the default page is the default limit, so the two controls cannot disagree.
- **`DataTable` keeps three facts apart** — `src/lib/datatable.ts` `rowsSummary(shown, limit,
  fetched, reach)`: rows the server returned (`fetched`), rows on screen (`shown`), the applied
  `limit`, and how more rows can be reached (`reach`: `limit` when the page has a limit control,
  `cursor` when the next page does, `none` by default). A footer may only advise an action the
  page actually offers — "raise the limit" on the cursor-paginated review queue was a live
  defect. The footer renders whenever `serverLimit` is set, even without client pagination; empty
  states render *inside* the table body so headers survive; `filterable` opts into a global text
  filter, `numeric` opts a column into `tabular-nums`. Never hand-roll a table footer or a
  truncation notice — the copy is unit-tested and a bespoke one drifts.
- **Zod schemas are tolerant by design** (`.catch([])` / `.catch({})`). Do not "tighten" them: the
  live API returns empty arrays for fields that are simply not populated yet, and a strict schema
  would turn that into a user-facing error.
- **Error handling goes through `ApiError`.** Do not inspect `response.ok` in a feature file. Branch
  on `error.kind` / `error.needsKey`.
- **`formatCount` / `formatUptime` / `formatScore` / `percent`** from `src/lib/format.ts` for all
  numbers. No ad-hoc `toLocaleString()` in panels.
- Strict TypeScript: `strict`, `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax`. No
  `any`. No `console.*` in `src/`.
- Conventional Commits. `main` branch. Keep the tree clean.

## Verifying a change

```bash
bun run typecheck    # tsc -b --force
bun run test         # 924 vitest specs across 62 files
bun run build        # must be warning-free
```

After any deploy:

```bash
curl -sI https://studio.zolai.space/            | head -1   # 200
curl -sI https://studio.zolai.space/word/pasian | head -1   # 200 (SPA fallback)
curl -sI https://api.zolai.space/health         | head -1   # 200 (no regression)
ssh pcore-server 'sudo -n nginx -t'
```

After any CSS change, confirm **both** themes ship in the built stylesheet:

```bash
grep -o ':root{[^}]*}' dist/assets/*.css | head -c 120   # light tokens
grep -o '\.dark{[^}]*}' dist/assets/*.css | head -c 120 # dark tokens
```

## Deploy mechanics

- `scripts/deploy.sh` (wrapped by `bun run deploy`) builds, rsyncs `dist/` to
  `pcore-server:/var/www/zolai-studio`, runs `nginx -t`, then reloads. It **does not** edit the
  nginx config — the vhost `/etc/nginx/sites-available/zolai-studio` is installed by hand, and its
  reference copy lives in `deploy/nginx/zolai-explorer.conf`.
- `--delete` is guarded: the script aborts unless the remote dir ends in `/zolai-studio`.
- The build must carry an absolute `VITE_API_BASE` (`.env.production`, committed). The script greps
  the bundle for it and for the absence of `/api/v1/health` before shipping.
- Back up a vhost before any manual config edit.

## Context

`data/zolai.db` and the API are maintained in the `zolai-core` repo. The canonical tables this UI
summarises live in `context/architecture.md` and `docs/database/tables.md` at the workspace root —
check those when a count looks wrong, rather than "fixing" the dashboard.

Language ground truth: **ZVS 2018** — SOV word order, ergative `in`, `kei` for negation in all
persons, `hiam` for yes/no questions, `bang hang` + V + S + `hiam` for content questions. Do not
introduce deprecated forms (`pathian`, `ram`, `fapa`, `bawipa`, `siangpahrang`, `cu/cun`) into UI
copy or test fixtures.

## Workspace alignment (2026-11-24)

`zolai-explorer` is the live React + Vite + shadcn/ui Studio workbench at
studio.zolai.space. This repo follows the workspace-canonical 7-stage SDLC and
document map; no stage gate is skipped.

### ALIGNMENT RECORD — zolai-explorer

- Canonical SDLC: [`../docs/SDLC.md`](../docs/SDLC.md)
- Canonical source-of-truth: [`../docs/governance/source-of-truth.md`](../docs/governance/source-of-truth.md)
- Status: aligned 2026-11-24; React + Vite architecture unchanged. Next.js → Vite
  and React + Vite + API decoupling are issues only, not implemented.

### FRONTEND ALIGNMENT RECORD — zolai-explorer

- Existing shadcn/ui + Tailwind layer is primary; no Ant Design added.
- React + Vite + shadcn/ui retained; no framework migration or new component kit.

### REUSE-FIRST RECORD — zolai-explorer

- New components / UI kits: `none created — reused existing`.
- Reused existing shadcn components and styling utilities; no dependency edits.
