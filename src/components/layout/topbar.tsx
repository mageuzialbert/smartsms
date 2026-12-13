import { Fragment, useEffect, useMemo, useRef } from 'react'
import { ChevronRight, Menu, MessageSquareText } from 'lucide-react'
import { Link, useLocation, useMatches } from 'react-router'

import { useShell } from '@/components/layout/shell-context'
import { brand } from '@/config/brand'
import { matchNav, visibleNavigation } from '@/config/navigation'
import { useSession } from '@/features/auth/session'
import { cn } from '@/lib/utils'

/**
 * Top bar: where you are (breadcrumbs) and the customer's SMS balance. Its
 * height is published as --shell-top for full-height screens.
 */
export function Topbar() {
  const session = useSession()
  const { pathname } = useLocation()
  const { setMobileOpen } = useShell()
  const headerRef = useRef<HTMLElement>(null)

  const match = useMemo(() => matchNav(visibleNavigation(session), pathname), [session, pathname])
  // A page below a menu entry (an edit form, say) names itself with `handle: { crumb }` on its route.
  const matches = useMatches()
  const routeCrumb = match?.exact
    ? undefined
    : [...matches].reverse().map((m) => (m.handle as { crumb?: string } | undefined)?.crumb).find(Boolean)
  const pageTitle = routeCrumb ?? match?.link?.title ?? match?.section.title ?? brand.name
  const showCrumbs = session.app.theme?.breadcrumbs ?? true

  const crumbs: { label: string; to?: string; current?: boolean }[] = []
  if (match) {
    if (match.link && match.section.title !== match.link.title) {
      crumbs.push({ label: match.section.title })
    }
    const page = match.link ?? (match.section.to ? match.section : null)
    if (page) {
      crumbs.push(match.exact ? { label: page.title, current: true } : { label: page.title, to: page.to })
    } else if (!match.link) {
      crumbs.push({ label: match.section.title })
    }
  }
  if (routeCrumb) {
    crumbs.push({ label: routeCrumb, current: true })
  }

  useEffect(() => {
    const header = headerRef.current
    if (!header) return
    const publish = () => document.documentElement.style.setProperty('--shell-top', `${header.offsetHeight}px`)
    publish()
    const observer = new ResizeObserver(publish)
    observer.observe(header)
    return () => observer.disconnect()
  }, [])

  // The same page in the classic app (paths mirror the Blade ones).

  return (
    <header ref={headerRef} className="sticky top-0 z-30 border-b border-line bg-canvas">
      <div className="flex h-14 items-center gap-3 px-4 sm:px-6">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open menu"
          className="-ml-1 flex size-10 items-center justify-center rounded-lg text-ink-muted transition hover:bg-raised-strong hover:text-ink lg:hidden"
        >
          <Menu className="size-5" />
        </button>

        <p className={cn('max-w-[45%] shrink-0 truncate text-title font-bold text-ink', showCrumbs && 'md:hidden')}>{pageTitle}</p>

        {/* Breadcrumbs can be turned off in the theme customizer; the page title shows instead. */}
        <nav aria-label="Breadcrumb" className={cn('hidden min-w-36 shrink', showCrumbs && 'md:block')}>
          <ol className="flex items-center gap-1.5 text-body font-medium text-ink-soft">
            <li>
              <Link to="/" className="rounded-md px-1 transition hover:text-ink">
                {brand.shortName}
              </Link>
            </li>
            {crumbs.map((crumb) => (
              <Fragment key={crumb.label}>
                <li aria-hidden>
                  <ChevronRight className="size-3.5" />
                </li>
                <li className="min-w-0">
                  {crumb.to ? (
                    <Link to={crumb.to} className="block truncate transition hover:text-ink">
                      {crumb.label}
                    </Link>
                  ) : (
                    <span
                      aria-current={crumb.current ? 'page' : undefined}
                      className={cn('block truncate', crumb.current && 'font-semibold text-ink')}
                    >
                      {crumb.label}
                    </span>
                  )}
                </li>
              </Fragment>
            ))}
          </ol>
        </nav>

        <div aria-hidden className="min-w-0 flex-1" />

        <div className="flex items-center gap-2">
          {session.active_portal === 'customer' && session.user.sms_unit !== null && (
            <SmsBalance units={session.user.sms_unit} />
          )}
        </div>
      </div>
    </header>
  )
}

/** The customer's SMS units; "-1" means the plan has no limit. */
function SmsBalance({ units }: { units: string }) {
  const unlimited = units === '-1'
  const amount = Number(units)
  const label = unlimited ? 'Unlimited' : Number.isFinite(amount) ? amount.toLocaleString() : units

  return (
    <div
      className="glass-input flex h-9 items-center gap-2 rounded-lg px-3 text-body font-semibold text-ink"
      title="SMS balance"
    >
      <MessageSquareText className="size-4 text-brand-600" />
      <span className="tabular-nums">{label}</span>
      <span className="hidden font-medium text-ink-soft sm:inline">units</span>
    </div>
  )
}
