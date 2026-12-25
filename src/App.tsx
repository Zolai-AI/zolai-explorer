import { Suspense, lazy, useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { KeyRound } from 'lucide-react'
import { AppShell } from './components/AppShell'
/*
 * Pages load on demand. The whole studio used to ship as one ~1.37MB chunk
 * that a phone had to fetch before it could paint anything; only the shell and
 * the landing page are needed for first render, so everything else is a
 * dynamic import behind <Suspense>.
 *
 * The tests render page components directly under their own MemoryRouter, so
 * they never cross this boundary — a suspended component cannot be resolved by
 * renderToStaticMarkup, and none of them depend on it.
 */
const Dashboard = lazy(() => import('./routes/Dashboard').then((m) => ({ default: m.Dashboard })))
const Word = lazy(() => import('./routes/Word').then((m) => ({ default: m.Word })))
const Analyze = lazy(() => import('./routes/Analyze').then((m) => ({ default: m.Analyze })))
const Search = lazy(() => import('./routes/Search').then((m) => ({ default: m.Search })))
const Dictionary = lazy(() => import('./routes/Dictionary').then((m) => ({ default: m.Dictionary })))
const Sentences = lazy(() => import('./routes/Sentences').then((m) => ({ default: m.Sentences })))
const POS = lazy(() => import('./routes/POS').then((m) => ({ default: m.POS })))
const Admin = lazy(() => import('./routes/Admin').then((m) => ({ default: m.Admin })))
const Rag = lazy(() => import('./routes/Rag').then((m) => ({ default: m.Rag })))
const Data = lazy(() => import('./routes/Data').then((m) => ({ default: m.Data })))
const Links = lazy(() => import('./routes/Links').then((m) => ({ default: m.Links })))
const Login = lazy(() => import('./routes/Login').then((m) => ({ default: m.Login })))
const Settings = lazy(() => import('./routes/Settings').then((m) => ({ default: m.Settings })))
const Assistant = lazy(() => import('./routes/Assistant').then((m) => ({ default: m.Assistant })))
const Playground = lazy(() => import('./routes/Playground').then((m) => ({ default: m.Playground })))
const Agent = lazy(() => import('./routes/Agent').then((m) => ({ default: m.Agent })))
const Orchestra = lazy(() => import('./routes/Orchestra').then((m) => ({ default: m.Orchestra })))
const Review = lazy(() => import('./routes/Review').then((m) => ({ default: m.Review })))
const TTS = lazy(() => import('./routes/TTS').then((m) => ({ default: m.TTS })))
const STT = lazy(() => import('./routes/STT').then((m) => ({ default: m.STT })))
const IPA = lazy(() => import('./routes/IPA').then((m) => ({ default: m.IPA })))
const Telegram = lazy(() => import('./routes/Telegram').then((m) => ({ default: m.Telegram })))
const Contribute = lazy(() => import('./routes/Contribute').then((m) => ({ default: m.Contribute })))
const Requests = lazy(() => import('./routes/Requests').then((m) => ({ default: m.Requests })))
const NotFound = lazy(() => import('./routes/NotFound').then((m) => ({ default: m.NotFound })))
import { KeyDialog } from './components/KeyDialog'
import { Empty } from './components/Empty'
import { ErrorState } from './components/ErrorState'
import { Button } from './components/ui/button'
import { Toaster } from './components/ui/sonner'
import { TooltipProvider } from './components/ui/tooltip'
import { queryClient } from './lib/queryClient'
import { hydrateTtsCache } from './lib/ttsCache'
import { Skeleton } from './components/Skeleton'
import { ROLES, can, roleBadge, useAuthMeQuery, type Role } from './lib/auth'
import {
  DASHBOARD_PATH,
  PARAM_VARIANTS,
  ROUTES,
  gateMinimum,
  routeByPath,
  routePathForVariant,
  signInPath,
  type RoutePath,
} from './lib/routes'

/**
 * Role gate for a route.
 *
 * A missing privilege renders a **prompt** (what is wrong, how to fix it, and the
 * sign-in page one click away) — never a 404. The route component itself never
 * runs without its role, so an admin-only panel cannot fire an admin API call on
 * a member key.
 */
export function RequireRole({ minimum, children }: { minimum: Role; children: ReactNode }) {
  const identity = useAuthMeQuery()
  // The role comes from the registry via the server's answer; nothing here
  // hardcodes a role name (the drift guard in `routes.test.ts` enforces it).
  const role = identity.data?.role
  const location = useLocation()
  const [keyDialogOpen, setKeyDialogOpen] = useState(false)

  if (role && can(role, minimum)) return <>{children}</>

  // The server has not answered yet. That is not "you are anonymous" — it is
  // "we do not know yet", and saying otherwise showed a signed-in admin an
  // access wall whenever `/auth/me` was slow.
  if (identity.isPending) {
    return (
      <div className="flex flex-col gap-3" aria-busy="true">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-96 max-w-full" />
        <Skeleton className="h-40 w-full" />
        <span className="sr-only">Checking your access…</span>
      </div>
    )
  }

  // The check *failed* — the server never answered (network, timeout, 5xx) or
  // the body did not parse. That is neither "you are anonymous" nor "still in
  // flight": showing the access wall here would blame a key that was never
  // actually refused, so the failure gets its own honest, retryable surface.
  if (identity.isError) {
    return (
      <ErrorState error={identity.error} onRetry={() => void identity.refetch()} />
    )
  }

  const needed = roleBadge(minimum)
  // Reached only once the server has answered and the role falls short; the
  // least-privileged role stands in while the answer is in flight.
  const have = roleBadge(role ?? ROLES[0])

  return (
    <div className="flex flex-col gap-4">
      <Empty
        title={`${needed.label} access required`}
        hint={`This area needs the ${needed.label.toLowerCase()} role on the server. You are currently ${have.label.toLowerCase()} — sign in with a credential that carries it.`}
        icon={<KeyRound className="size-5" aria-hidden />}
      >
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
          {/* Sign in first: it verifies the credential before storing it, so a
              rejected paste cannot leave the browser in a half-authenticated
              state. */}
          <Button className="h-10" asChild>
            <Link to={signInPath(location.pathname)}>
              <KeyRound aria-hidden />
              Sign in…
            </Link>
          </Button>
          <Button className="h-10" variant="outline" onClick={() => setKeyDialogOpen(true)}>
            <KeyRound aria-hidden />
            Paste a key…
          </Button>
        </div>
        <p className="mt-2 max-w-prose text-[11px] leading-relaxed text-muted-foreground">
          {needed.hint}
        </p>
      </Empty>
      <KeyDialog open={keyDialogOpen} onClose={() => setKeyDialogOpen(false)} />
    </div>
  )
}

/**
 * Panel per registry path.
 *
 * Keyed by `RoutePath`, so a registry entry without a component — or a component
 * for a path that no longer exists — fails `tsc` instead of producing a dead
 * nav card. The `/word/:word` deep link is a `PARAM_VARIANTS` entry and reuses
 * the `/word` panel.
 *
 * The panels are **ungated** on purpose: `pageFor` wraps them in `RequireRole`
 * using `gateMinimum(routeByPath(path))`, so a role is written down exactly
 * once — in `src/lib/routes.ts`. Hand-writing `minimum="admin"` here is what
 * let the `/settings` gate silently disagree with the registry.
 */
const PAGES: Record<RoutePath, ReactNode> = {
  '/': <Dashboard />,
  '/login': <Login />,
  '/word': <Word />,
  '/analyze': <Analyze />,
  '/search': <Search />,
  '/rag': <Rag />,
  '/assistant': <Assistant />,
  '/playground': <Playground />,
  '/agent': <Agent />,
  '/orchestra': <Orchestra />,
  '/data': <Data />,
  '/links': <Links />,
  '/review': <Review />,
  '/dictionary': <Dictionary />,
  '/sentences': <Sentences />,
  '/pos': <POS />,
  '/contribute': <Contribute />,
  '/requests': <Requests />,
  '/tts': <TTS />,
  '/stt': <STT />,
  '/ipa': <IPA />,
  '/telegram': <Telegram />,
  '/settings': <Settings />,
  '/admin': <Admin />,
}

/** `/word` → `word` (React Router paths are relative, and `/` is the index). */
function relativePath(path: RoutePath): string {
  return path === DASHBOARD_PATH ? '' : path.replace(/^\//, '')
}

/** Render the panel for a registry path, gating on the registry's own minRole. */
function pageFor(path: RoutePath | undefined): ReactNode {
  if (!path) return <NotFound />
  const page = PAGES[path]
  const minimum = gateMinimum(routeByPath(path))
  return minimum ? <RequireRole minimum={minimum}>{page}</RequireRole> : page
}

export function App() {
  useEffect(() => {
    void hydrateTtsCache()
  }, [])

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
          {/* Fallback for a page still downloading. Padding is small-screen
              first so it never forces a horizontal scroll on a phone. */}
          <Suspense
            fallback={
              <div className="space-y-4 p-4 sm:p-6" role="status" aria-live="polite">
                <span className="sr-only">Loading page</span>
                <Skeleton className="h-8 w-48" />
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-24 w-full" />
              </div>
            }
          >
          <Routes>
            <Route element={<AppShell />}>
              {/* Generated from the route registry — see src/lib/routes.ts. */}
              {ROUTES.map((spec) =>
                spec.path === DASHBOARD_PATH ? (
                  <Route key={spec.id} index element={pageFor(spec.path)} />
                ) : (
                  <Route key={spec.id} path={relativePath(spec.path)} element={pageFor(spec.path)} />
                ),
              )}
              {PARAM_VARIANTS.map((variant) => {
                const base = routePathForVariant(variant.pattern)
                return (
                  <Route
                    key={variant.pattern}
                    path={relativePath(variant.pattern as RoutePath)}
                    element={pageFor(base)}
                  />
                )
              })}
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
          </Suspense>
          <Toaster position="bottom-right" />
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  )
}