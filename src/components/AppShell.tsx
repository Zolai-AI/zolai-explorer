import { useCallback, useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Menu, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { NAV_ITEMS, Sidebar } from './Sidebar'
import { TopBar } from './TopBar'
import { AuthBanner } from './AuthBanner'
import { HealthObserver } from './HealthObserver'
import { KeyDialog } from './KeyDialog'
import { CommandPalette } from './CommandPalette'
import { Button } from './ui/button'
import { Hint } from './Hint'
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from './ui/sheet'
import { readSidebarCollapsed, writeSidebarCollapsed } from '../lib/sidebar'
import { DASHBOARD_PATH } from '../lib/routes'

/**
 * App shell.
 *
 * Mobile-first: below `lg` the navigation lives in a shadcn `<Sheet>` drawer
 * opened from a hamburger in the top bar; from `lg` up it is a persistent
 * sidebar that can collapse to an icon rail. The routed panel area spans the
 * **full** viewport width on desktop — the former `max-w-6xl` cap left a
 * centred column of unused space on wide displays (#25), and tables/charts
 * are exactly what that width is for. Line-length guards stay where they
 * belong instead: prose keeps `max-w-prose`, forms keep their narrow columns.
 *
 * The collapse toggle is now at the TOP of the sidebar for discoverability.
 * The sidebar uses `sticky top-0` + `h-screen` so it stays in view while
 * the main content scrolls.
 */
export function AppShell() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [keyDialogOpen, setKeyDialogOpen] = useState(false)
  const [keyDialogReason, setKeyDialogReason] = useState<string | undefined>(undefined)
  const [collapsed, setCollapsed] = useState(false)
  const location = useLocation()

  // Never leave the drawer open across a navigation.
  useEffect(() => setMobileNavOpen(false), [location.pathname])

  // A navigation that inherits the old scroll position lands the user in the
  // middle of a page they have not read, with its `<h1>` above the fold behind
  // the sticky bar (#19). The document is the scroller here — `html/body/#root`
  // are `height:100%` and nothing wraps `<main>` in an overflow container, so
  // the only `overflow-y-auto` in the shell is the sidebar's own nav list.
  useEffect(() => {
    globalThis.window.scrollTo({ top: 0 })
  }, [location.pathname])

  // The rail is a pure `lg+` affordance; read the persisted choice after mount
  // so the server-free first paint always shows the full sidebar.
  useEffect(() => setCollapsed(readSidebarCollapsed(globalThis.localStorage)), [])

  const toggleCollapsed = useCallback(() => {
    setCollapsed((current) => {
      writeSidebarCollapsed(globalThis.localStorage, !current)
      return !current
    })
  }, [])

  const openKeyDialog = useCallback((reason?: string) => {
    setKeyDialogReason(reason)
    setKeyDialogOpen(true)
  }, [])

  const active = NAV_ITEMS.find((item) =>
    item.to === DASHBOARD_PATH
      ? location.pathname === DASHBOARD_PATH
      : location.pathname.startsWith(item.to),
  )

  useEffect(() => {
    const label = active?.label
    document.title = label ? `${label} · Zolai Studio` : 'Zolai Studio'
  }, [active])

  return (
    <div className="flex min-h-full bg-background">
      {/* The single `/health` poll, hoisted into the shell so it runs
          continuously at every viewport width — not only while the ⋯ menu that
          holds the pill happens to be open (issue #7). Renders nothing; the pill
          and the dashboard read its cache. Pausing (the ⋯ checkbox, a different
          subtree) stops this loop too via the shared store. */}
      <HealthObserver />
      {/* Persistent sidebar from lg up; collapsible to an icon rail. */}
      <aside
        data-collapsed={collapsed ? 'true' : 'false'}
        className={`
          sticky top-0 z-10
          hidden h-screen shrink-0 border-r bg-sidebar transition-[width,margin] lg:block
          ${collapsed ? 'w-16' : 'w-60'}
        `}
      >
        {/* Collapse toggle at TOP — always visible, never scrolled away */}
        <div className="border-b p-1.5 flex-shrink-0">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                onClick={toggleCollapsed}
                className="h-9 w-full justify-start gap-2 px-2 text-xs text-muted-foreground"
                aria-pressed={collapsed}
                // The icon-only form has no visible text, so the accessible name has
                // to come from aria-label; the expanded form's label ("Collapse") is
                // a substring of it, which keeps WCAG 2.5.3 satisfied. A native title
                // would be invisible to keyboard and touch and fails 1.4.13.
                aria-label={collapsed ? 'Expand the sidebar' : 'Collapse the sidebar to icons'}
              >
                {collapsed ? (
                  <PanelLeftOpen className="size-4 shrink-0" aria-hidden />
                ) : (
                  <>
                    <PanelLeftClose className="size-4 shrink-0" aria-hidden />
                    <span className="truncate">Collapse</span>
                  </>
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">
              {collapsed ? 'Expand the sidebar' : 'Collapse the sidebar to icons'}
            </TooltipContent>
          </Tooltip>
        </div>

        {/* Navigation content — scrolls independently, toggle stays pinned at top */}
        <div className="flex-1 overflow-y-auto">
          <Sidebar collapsed={collapsed} />
        </div>
      </aside>

      {/* The content column is a query container so TopBar's tiers are keyed to
          the width the header actually has — viewport minus this sidebar — rather
          than to the viewport, which at `lg` reads 1024 before the 239px rail has
          taken its share and includes the 15px scrollbar gutter. */}
      <div className="@container flex min-w-0 flex-1 flex-col">
        <TopBar
          nav={
            <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-10 lg:hidden"
                  aria-label="Open navigation"
                >
                  <Menu aria-hidden />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72 p-0">
                <SheetHeader className="border-b px-4 py-3 text-left">
                  <SheetTitle className="text-sm">Zolai Explorer</SheetTitle>
                  <SheetDescription className="text-xs">
                    {active?.description ?? 'Read-mostly studio for the Zolai Core API'}
                  </SheetDescription>
                </SheetHeader>
                {/* The drawer below `lg` is always the full labelled list — the
                    rail is a desktop-only affordance. */}
                <Sidebar onNavigate={() => setMobileNavOpen(false)} />
              </SheetContent>
            </Sheet>
          }
          onOpenPalette={() => setPaletteOpen(true)}
          onOpenApiKey={openKeyDialog}
        />

        <main className="min-w-0 flex-1 px-3 py-4 sm:px-5 sm:py-6">
          {/* Full-bleed content column: gutters come from <main>'s padding,
              not from a centred max-width clamp (#25). */}
          <div className="w-full">
            {/* Auth-mode notice (warn → enforce) sits above every panel. */}
            <AuthBanner />
            <Outlet />
          </div>
        </main>

        <footer className="border-t px-3 py-3 text-xs leading-relaxed text-muted-foreground sm:px-5">
          <p className="flex max-w-prose flex-wrap items-center gap-1">
            Zolai Studio · ZVS 2018 · SOV · ergative <span className="font-mono">in</span> ·{' '}
            <span className="font-mono">kei</span> negation
            <Hint label="Studio language and honesty rules">
              Read-mostly workbench for the Zolai Core API. Role-gated writes go through the
              credential you sign in with. The assistant and <span className="font-mono">/rag</span>{' '}
              name the provider · model that wrote an answer; with no provider they return the
              retrieved evidence and say so on the panel.
            </Hint>
          </p>
        </footer>
      </div>

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} onOpenApiKey={openKeyDialog} />
      <KeyDialog
        open={keyDialogOpen}
        reason={keyDialogReason}
        onClose={() => setKeyDialogOpen(false)}
      />
    </div>
  )
}
