import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ArrowLeftRight, Check, ChevronDown, ChevronsUpDown, LogOut, Moon, Search, Settings, UserRound, X } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'

import { BrandLogo } from '@/components/brand-mark'
import { FIND_SHORTCUT, useShell } from '@/components/layout/shell-context'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Kbd } from '@/components/ui/kbd'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { brand } from '@/config/brand'
import {
  matchNav,
  navPages,
  SECTION_TONE,
  searchPages,
  visibleNavigation,
  type NavGroup,
  type NavMatch,
  type NavPage,
  type NavSection,
} from '@/config/navigation'
import { classicUrl, useLogout, useReplaceSession, useSession } from '@/features/auth/session'
import { api, errorMessage } from '@/lib/api'
import type { Session } from '@/types/api'
import { useCan } from '@/lib/permissions'
import { setTheme, useTheme } from '@/lib/theme'
import { cn } from '@/lib/utils'

const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600'

/**
 * Main menu: grouped sections, folder-tree pages, "Find a page" search (⌘K),
 * an icon-only mode on desktop with flyout menus, and a drawer on phones.
 */
export function AppSidebar() {
  const session = useSession()
  const { pathname } = useLocation()
  const { collapsed, mobileOpen, setMobileOpen } = useShell()
  const groups = useMemo(() => visibleNavigation(session), [session])
  const match = useMemo(() => matchNav(groups, pathname), [groups, pathname])

  // One section open at a time; the current page's section opens on arrival.
  const currentSection = match?.section.items ? match.section.id : null
  const [expanded, setExpanded] = useState<string | null>(currentSection)
  const [seenSection, setSeenSection] = useState(currentSection)
  if (currentSection !== seenSection) {
    setSeenSection(currentSection)
    if (currentSection) setExpanded(currentSection)
  }

  const shared = { groups, match, expanded, setExpanded }

  return (
    <>
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 hidden border-r border-line bg-canvas transition-[width] duration-300 ease-out lg:block',
          collapsed ? 'w-[76px]' : 'w-[264px]',
        )}
      >
        <SidebarPanel variant="desktop" compact={collapsed} {...shared} />
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          showCloseButton={false}
          className="glass-panel-heavy w-[min(300px,86vw)] gap-0 border-0 p-0 shadow-pop sm:max-w-none"
        >
          <SheetTitle className="sr-only">Main menu</SheetTitle>
          <SheetDescription className="sr-only">Pages you can open</SheetDescription>
          <SidebarPanel variant="mobile" compact={false} onClose={() => setMobileOpen(false)} {...shared} />
        </SheetContent>
      </Sheet>
    </>
  )
}

interface PanelProps {
  variant: 'desktop' | 'mobile'
  compact: boolean
  groups: NavGroup[]
  match: NavMatch | null
  expanded: string | null
  setExpanded: (update: (id: string | null) => string | null) => void
  onClose?: () => void
}

function SidebarPanel({ variant, compact, groups, match, expanded, setExpanded, onClose }: PanelProps) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { searchRequest, requestSearch, setMobileOpen } = useShell()
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const navRef = useRef<HTMLElement>(null)
  const handledSearch = useRef(0)

  const pages = useMemo(() => navPages(groups), [groups])
  const results = useMemo(() => searchPages(pages, query), [pages, query])
  const searching = !compact && query.trim() !== ''
  const optionId = (page: NavPage) => `${variant}-page-${page.to.replace(/\W+/g, '-')}`

  // ⌘K asks the visible panel to focus its search field.
  useEffect(() => {
    if (!searchRequest || compact || searchRequest.variant !== variant || handledSearch.current === searchRequest.n) return
    handledSearch.current = searchRequest.n
    inputRef.current?.focus()
    inputRef.current?.select()
  }, [searchRequest, compact, variant])

  // Keep the current page in view after navigating or folding the menu.
  useEffect(() => {
    const timer = window.setTimeout(
      () => navRef.current?.querySelector('[data-current="true"]')?.scrollIntoView({ block: 'nearest' }),
      300,
    )
    return () => window.clearTimeout(timer)
  }, [pathname, compact])

  const go = (to: string) => {
    navigate(to)
    setMobileOpen(false)
  }

  const choose = (page: NavPage | undefined) => {
    if (!page) return
    setQuery('')
    inputRef.current?.blur()
    go(page.to)
  }

  const onSearchKey = (event: KeyboardEvent<HTMLInputElement>) => {
    const count = results.length
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (count) setCursor((c) => (c + 1) % count)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (count) setCursor((c) => (c - 1 + count) % count)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      choose(results[cursor])
    } else if (event.key === 'Escape') {
      if (query) {
        event.stopPropagation()
        setQuery('')
      } else {
        inputRef.current?.blur()
      }
    }
  }

  const clearSearch = () => {
    setQuery('')
    inputRef.current?.focus()
  }

  return (
    <div className="relative flex h-full flex-col">
      {/* Brand */}
      <div
        className={cn(
          'flex shrink-0 items-center',
          compact ? 'flex-col gap-3 pt-3 pb-3' : 'h-14 gap-2.5 pr-4 pl-4',
        )}
      >
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          aria-label={`${brand.name} home`}
          className={cn(
            'flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-primary-foreground',
            focusRing,
          )}
        >
          <BrandLogo className="size-5" />
        </Link>
        {!compact && (
          <div className="min-w-0 flex-1">
            <p className="truncate text-emphasis font-semibold text-ink">{brand.name}</p>
            <p className="truncate text-meta text-ink-soft">{brand.tagline}</p>
          </div>
        )}
        {variant === 'desktop' && <FoldHandle compact={compact} />}
        {variant === 'mobile' && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className={cn(
              '-mr-2 flex size-10 items-center justify-center rounded-lg text-ink-muted transition hover:bg-raised-strong hover:text-ink',
              focusRing,
            )}
          >
            <X className="size-[18px]" />
          </button>
        )}
      </div>

      {/* Find a page */}
      <div className={cn('shrink-0 pb-2', compact ? 'flex justify-center' : 'px-3')}>
        {compact ? (
          <IconTip label={`Find a page  ${FIND_SHORTCUT}`}>
            <button
              type="button"
              onClick={requestSearch}
              aria-label={`Find a page (${FIND_SHORTCUT})`}
              className={cn(
                'flex size-10 items-center justify-center rounded-lg text-ink-soft transition hover:bg-raised-strong hover:text-ink',
                focusRing,
              )}
            >
              <Search className="size-[18px]" />
            </button>
          </IconTip>
        ) : (
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 z-10 size-[15px] -translate-y-1/2 text-ink-soft" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setCursor(0)
              }}
              onKeyDown={onSearchKey}
              role="combobox"
              aria-label="Find a page"
              aria-autocomplete="list"
              aria-expanded={searching}
              aria-controls={`${variant}-page-results`}
              aria-activedescendant={searching && results[cursor] ? optionId(results[cursor]) : undefined}
              placeholder="Find a page…"
              autoComplete="off"
              spellCheck={false}
              className="glass-input h-9 w-full rounded-lg pr-12 pl-9 text-body font-medium text-ink placeholder:text-ink-soft"
            />
            {query ? (
              <button
                type="button"
                onClick={clearSearch}
                aria-label="Clear search"
                className="absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-ink-soft hover:bg-raised-strong hover:text-ink"
              >
                <X className="size-3.5" />
              </button>
            ) : (
              variant === 'desktop' && <ShortcutKbd className="absolute top-1/2 right-2 -translate-y-1/2">{FIND_SHORTCUT}</ShortcutKbd>
            )}
          </div>
        )}
      </div>

      {/* Menu */}
      <nav
        ref={navRef}
        aria-label="Main"
        className={cn('nav-scroll min-h-0 flex-1 overflow-y-auto px-3 pt-2 pb-4', compact ? 'scrollbar-none' : 'scrollbar-warm')}
      >
        {searching ? (
          results.length ? (
            <ul id={`${variant}-page-results`} role="listbox" aria-label="Matching pages" className="space-y-0.5">
              {results.map((page, index) => {
                const Icon = page.icon
                return (
                  <li
                    key={page.to}
                    id={optionId(page)}
                    role="option"
                    aria-selected={index === cursor}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseMove={() => setCursor(index)}
                    onClick={() => choose(page)}
                    className={cn(
                      'flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 transition-colors',
                      index === cursor && 'bg-raised-strong',
                    )}
                  >
                    <Icon className={cn('size-4 shrink-0', index === cursor ? 'text-brand-600' : 'text-ink-soft')} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-body font-semibold text-ink">
                        <Highlight text={page.title} query={query} />
                      </span>
                      <span className="block truncate text-meta text-ink-soft">
                        {page.parent ? `${page.group} › ${page.parent}` : page.group}
                      </span>
                    </span>
                    {page.to === pathname && <span className="text-caption font-semibold text-brand-700">Open</span>}
                  </li>
                )
              })}
            </ul>
          ) : (
            <div id={`${variant}-page-results`} className="px-3 py-10 text-center">
              <p className="text-body font-semibold text-ink">No page matches “{query.trim()}”</p>
              <p className="mt-1 text-xs text-ink-soft">Try a shorter word, like “sms” or “contacts”.</p>
              <button
                type="button"
                onClick={clearSearch}
                className="mt-4 rounded-lg border border-line bg-card px-3 py-1.5 text-body font-semibold text-ink transition hover:border-input"
              >
                Clear search
              </button>
            </div>
          )
        ) : (
          groups.map((group, index) => (
            <div key={group.title} className={cn(!compact && index > 0 && 'mt-5')}>
              {compact ? (
                index > 0 && <div aria-hidden className="mx-auto my-2 h-px w-6 bg-line" />
              ) : (
                <p className="mb-1 px-3 text-meta font-medium text-ink-soft">{group.title}</p>
              )}
              <ul className="space-y-0.5" aria-label={compact ? group.title : undefined}>
                {group.sections.map((section) => (
                  <SectionItem
                    key={section.id}
                    section={section}
                    compact={compact}
                    match={match}
                    pathname={pathname}
                    isOpen={!compact && expanded === section.id}
                    onToggle={() => setExpanded((id) => (id === section.id ? null : section.id))}
                    onNavigate={go}
                    onLinkClick={() => setMobileOpen(false)}
                  />
                ))}
              </ul>
            </div>
          ))
        )}
      </nav>

      <AccountButton compact={compact} />
    </div>
  )
}

interface SectionItemProps {
  section: NavSection
  compact: boolean
  match: NavMatch | null
  pathname: string
  isOpen: boolean
  onToggle: () => void
  /** For menus that pick a page without a link element (the flyout). */
  onNavigate: (to: string) => void
  /** Closes the phone drawer after a link is followed. */
  onLinkClick: () => void
}

function SectionItem({ section, compact, match, pathname, isOpen, onToggle, onNavigate, onLinkClick }: SectionItemProps) {
  const Icon = section.icon
  const items = section.items ?? []
  const inSection = match?.section.id === section.id
  const currentLink = inSection ? match?.link : undefined
  // The section reads as "current" when its current page is not visible (closed, or icon-only).
  const isCurrent = inSection && (!!section.to || !isOpen || !currentLink)
  const isTrail = inSection && !isCurrent
  const muted = section.to ? !section.ready : !items.some((item) => item.ready)

  const rowClass = cn(
    'group relative flex items-center rounded-md text-body transition-colors duration-150',
    focusRing,
    compact ? 'mx-auto size-10 justify-center data-[state=open]:bg-raised-strong data-[state=open]:text-ink' : 'h-8 w-full gap-2.5 px-2.5',
    isCurrent
      ? 'bg-raised-strong font-semibold text-ink'
      : isTrail
        ? 'font-semibold text-ink hover:bg-raised-strong'
        : cn('font-medium hover:bg-raised-strong hover:text-ink', muted ? 'text-ink-soft' : 'text-ink-muted'),
  )

  const content = (
    <>
      {isCurrent && (
        <span
          aria-hidden
          className={cn(
            'absolute top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-brand-600',
            compact ? '-left-[18px]' : '-left-3',
          )}
        />
      )}
      <Icon className={cn('size-[17px] shrink-0', SECTION_TONE[section.id] ?? 'text-ink-soft')} strokeWidth={2} />
      {!compact && <span className="flex-1 truncate text-left">{section.title}</span>}
      {!compact && !section.to && (
        <ChevronDown className={cn('size-3.5 text-ink-soft transition-transform duration-200', isOpen && 'rotate-180')} />
      )}
    </>
  )

  if (section.to) {
    const link = (
      <Link
        to={section.to}
        onClick={onLinkClick}
        aria-label={compact ? section.title : undefined}
        aria-current={pathname === section.to ? 'page' : undefined}
        data-current={isCurrent || undefined}
        className={rowClass}
      >
        {content}
      </Link>
    )
    return <li>{compact ? <IconTip label={section.title}>{link}</IconTip> : link}</li>
  }

  if (compact) {
    return (
      <li>
        <SectionFlyout section={section} currentLink={currentLink?.to} onNavigate={onNavigate}>
          <button type="button" aria-label={section.title} data-current={isCurrent || undefined} className={rowClass}>
            {content}
          </button>
        </SectionFlyout>
      </li>
    )
  }

  return (
    <li>
      <button type="button" onClick={onToggle} aria-expanded={isOpen} data-current={isCurrent || undefined} className={rowClass}>
        {content}
      </button>
      <div className="tree-collapse" data-open={isOpen}>
        <div>
          <ul className="tree-children" aria-label={`${section.title} pages`}>
            {items.map((item) => {
              const current = currentLink?.to === item.to
              return (
                <li key={item.to} className="tree-child">
                  <Link
                    to={item.to}
                    onClick={onLinkClick}
                    aria-current={current ? 'page' : undefined}
                    data-current={current || undefined}
                    className={cn('tree-child-link', !item.ready && !current && 'text-ink-soft')}
                  >
                    <span className="truncate">{item.title}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </li>
  )
}

/** Icon-only mode: a section's pages in a menu beside it, on hover or click. */
function SectionFlyout({
  section,
  currentLink,
  onNavigate,
  children,
}: {
  section: NavSection
  currentLink: string | undefined
  onNavigate: (to: string) => void
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const [pinned, setPinned] = useState(false)
  const closeTimer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(closeTimer.current), [])

  const cancelClose = () => window.clearTimeout(closeTimer.current)
  const scheduleClose = () => {
    cancelClose()
    if (!pinned) closeTimer.current = window.setTimeout(() => setOpen(false), 160)
  }
  const change = (next: boolean) => {
    setOpen(next)
    if (!next) setPinned(false)
  }

  return (
    <DropdownMenu open={open} onOpenChange={change} modal={false}>
      <DropdownMenuTrigger
        asChild
        onPointerEnter={(event) => {
          if (event.pointerType !== 'mouse') return
          cancelClose()
          setOpen(true)
        }}
        onPointerLeave={scheduleClose}
        onPointerDown={(event) => {
          // A click on a menu opened by hover keeps it open instead of closing it.
          if (open && !pinned) {
            event.preventDefault()
            setPinned(true)
          }
        }}
      >
        {children}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="right"
        align="start"
        sideOffset={22}
        alignOffset={-6}
        onPointerEnter={cancelClose}
        onPointerLeave={scheduleClose}
        onCloseAutoFocus={(event) => {
          if (!pinned) event.preventDefault()
        }}
        className="menu-surface w-56 rounded-xl p-1.5"
      >
        <DropdownMenuLabel className="px-2.5 pt-1.5 pb-1 text-caption font-semibold tracking-[0.1em] text-ink-soft uppercase">
          {section.title}
        </DropdownMenuLabel>
        {(section.items ?? []).map((item) => (
          <DropdownMenuItem
            key={item.to}
            onSelect={() => onNavigate(item.to)}
            aria-current={currentLink === item.to ? 'page' : undefined}
            className={cn(
              'rounded-lg px-2.5 py-2 text-body',
              currentLink === item.to
                ? 'bg-brand-100 font-semibold text-brand-900'
                : cn('font-medium focus:bg-brand-100/70', item.ready ? 'text-ink-muted' : 'text-ink-soft'),
            )}
          >
            <span className="truncate">{item.title}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function AccountButton({ compact }: { compact: boolean }) {
  const session = useSession()
  const { user, is_super_admin, active_portal } = session
  const can = useCan()
  const logout = useLogout()
  const navigate = useNavigate()
  const { setMobileOpen } = useShell()

  const name = [user.first_name, user.last_name].filter(Boolean).join(' ') || user.email
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
  const roleLabel = is_super_admin ? 'Super admin' : active_portal === 'admin' ? 'Administrator' : 'Customer'
  const dark = useTheme() === 'dark'
  const adminSettings = active_portal === 'admin' && can('general settings')
  const replaceSession = useReplaceSession()
  const otherPortal = active_portal === 'admin' ? 'customer' : 'admin'
  const switchPortal = async () => {
    try {
      const { data } = await api.post<Session>('/auth/portal', { portal: otherPortal })
      await replaceSession(data)
      setMobileOpen(false)
      navigate('/', { replace: true })
    } catch (error) {
      toast.error(errorMessage(error))
    }
  }

  const signOut = () => {
    logout.mutate(undefined, {
      onSuccess: () => navigate('/login', { replace: true }),
      onError: () => toast.error('Could not sign out. Try again.'),
    })
  }

  return (
    <div className="shrink-0 border-t border-line p-3">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={compact ? `Account: ${name}, ${roleLabel}` : undefined}
            className={cn(
              'flex items-center rounded-lg text-left transition-colors hover:bg-raised-strong data-[state=open]:bg-raised-strong',
              focusRing,
              compact ? 'mx-auto size-11 justify-center' : 'w-full gap-3 p-2',
            )}
          >
            {user.image_url ? (
              <img src={classicUrl(session, user.image_url)} alt="" className="size-8 shrink-0 rounded-full object-cover" />
            ) : (
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-700 text-meta font-semibold text-primary-foreground">
                {initials}
              </span>
            )}
            {!compact && (
              <>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body font-semibold text-ink">{name}</span>
                  <span className="block truncate text-meta text-ink-soft">{roleLabel}</span>
                </span>
                <ChevronsUpDown className="size-4 text-ink-soft" />
              </>
            )}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side={compact ? 'right' : 'top'}
          align={compact ? 'end' : 'start'}
          sideOffset={10}
          className="menu-surface w-60 rounded-xl p-1.5"
        >
          <div className="mb-1 border-b border-line px-2.5 pt-1.5 pb-2.5">
            <p className="truncate text-body font-semibold text-ink">{name}</p>
            <p className="truncate text-meta text-ink-soft">{user.email}</p>
          </div>
          <DropdownMenuItem
            onSelect={() => {
              setMobileOpen(false)
              navigate(active_portal === 'admin' ? '/admin/account' : '/account')
            }}
            className="rounded-lg px-2.5 py-2 text-body font-medium text-ink-muted focus:bg-brand-100/70 focus:text-ink"
          >
            <UserRound className="text-ink-soft" />
            My profile
          </DropdownMenuItem>
          {adminSettings && (
            <DropdownMenuItem
              onSelect={() => {
                setMobileOpen(false)
                navigate('/admin/settings')
              }}
              className="rounded-lg px-2.5 py-2 text-body font-medium text-ink-muted focus:bg-brand-100/70 focus:text-ink"
            >
              <Settings className="text-ink-soft" />
              Platform settings
            </DropdownMenuItem>
          )}
          {session.can_switch_portal && !session.impersonated_by && (
            <DropdownMenuItem
              onSelect={switchPortal}
              className="rounded-lg px-2.5 py-2 text-body font-medium text-ink-muted focus:bg-brand-100/70 focus:text-ink"
            >
              <ArrowLeftRight className="text-ink-soft" />
              {otherPortal === 'admin' ? 'Switch to admin' : 'Switch to customer view'}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            role="menuitemcheckbox"
            aria-checked={dark}
            onSelect={() => setTheme(dark ? 'light' : 'dark')}
            className="rounded-lg px-2.5 py-2 text-body font-medium text-ink-muted focus:bg-brand-100/70 focus:text-ink"
          >
            <Moon className="text-ink-soft" />
            Dark theme
            {dark && <Check className="ml-auto text-brand-700" />}
          </DropdownMenuItem>
          <DropdownMenuSeparator className="bg-line" />
          <DropdownMenuItem
            onSelect={signOut}
            disabled={logout.isPending}
            className="rounded-lg px-2.5 py-2 text-body font-medium text-alert-red focus:bg-destructive-soft focus:text-alert-red"
          >
            <LogOut className="text-alert-red" />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

/** Folds the menu to icons and back: a circle with a dot, inside the sidebar. */
function FoldHandle({ compact }: { compact: boolean }) {
  const { toggleCollapsed } = useShell()
  const label = compact ? 'Expand sidebar' : 'Collapse sidebar'

  return (
    <IconTip label={`${label}  [`} side={compact ? 'right' : 'bottom'}>
      <button
        type="button"
        onClick={toggleCollapsed}
        aria-label={label}
        aria-expanded={!compact}
        className={cn(
          'group/fold flex size-7 shrink-0 items-center justify-center rounded-full border border-line bg-card transition hover:border-input active:scale-95',
          focusRing,
        )}
      >
        <span
          aria-hidden
          className="size-2 rounded-full bg-brand-600 transition-transform duration-200 ease-out group-hover/fold:scale-125"
        />
      </button>
    </IconTip>
  )
}

function IconTip({ label, side = 'right', children }: { label: string; side?: 'right' | 'bottom'; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={side} sideOffset={side === 'right' ? 22 : 8} className="px-2.5 py-1.5 text-xs font-semibold whitespace-pre shadow-pop">
        {label}
      </TooltipContent>
    </Tooltip>
  )
}

export function ShortcutKbd({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <Kbd className={cn('h-5 min-w-5 rounded border border-line bg-card px-1.5 text-caption font-semibold text-ink-soft', className)}>
      {children}
    </Kbd>
  )
}

function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim()
  const index = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1
  if (index < 0) return text
  return (
    <>
      {text.slice(0, index)}
      <mark className="rounded-[3px] bg-brand-200 px-px text-inherit">{text.slice(index, index + q.length)}</mark>
      {text.slice(index + q.length)}
    </>
  )
}
