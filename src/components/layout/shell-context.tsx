import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

const COLLAPSED_KEY = 'sms.sidebarCollapsed'
const DESKTOP_QUERY = '(min-width: 1024px)'

export const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent)
export const FIND_SHORTCUT = IS_MAC ? '⌘K' : 'Ctrl K'

export function isDesktop() {
  return window.matchMedia(DESKTOP_QUERY).matches
}

interface SearchRequest {
  variant: 'desktop' | 'mobile'
  n: number
}

/** A screen that needs the room (the POS): the sidebar folded, or the sidebar and top bar hidden. */
export type ShellFocus = 'folded' | 'fullscreen'

interface ShellState {
  /** Desktop sidebar shows icons only. */
  collapsed: boolean
  toggleCollapsed: () => void
  /** Set by a screen while it is open; the saved sidebar choice is not changed. */
  focus: ShellFocus | null
  setFocus: (focus: ShellFocus | null) => void
  /** Mobile menu drawer. */
  mobileOpen: boolean
  setMobileOpen: (open: boolean) => void
  /** Bumped by ⌘K: the visible sidebar focuses its "Find a page" field. */
  searchRequest: SearchRequest | null
  requestSearch: () => void
}

const ShellContext = createContext<ShellState | null>(null)

/** The person's saved choice, or null when they never chose on this device. */
function readCollapsed(): boolean | null {
  try {
    const saved = localStorage.getItem(COLLAPSED_KEY)
    return saved === null ? null : saved === '1'
  } catch {
    return null
  }
}

/** `defaultCollapsed`: the platform default from the theme customizer, used until the person chooses. */
export function ShellProvider({ children, defaultCollapsed = false }: { children: ReactNode; defaultCollapsed?: boolean }) {
  // The user's choice, kept across visits. The POS folds the sidebar while it is open
  // (owner's request, 2026-12-11) through `focus`, which leaves this choice as it was.
  const [preference, setCollapsed] = useState(() => readCollapsed() ?? defaultCollapsed)
  const [focus, setFocus] = useState<ShellFocus | null>(null)
  // The sidebar opened by hand while a screen has it folded: for that visit only.
  const [unfolded, setUnfolded] = useState(false)
  if (focus === null && unfolded) {
    setUnfolded(false)
  }
  const collapsed = focus === null ? preference : !unfolded
  const [mobileOpen, setMobileOpen] = useState(false)
  const [searchRequest, setSearchRequest] = useState<SearchRequest | null>(null)
  const setPreference = useCallback((next: boolean) => {
    setCollapsed(next)
    try {
      localStorage.setItem(COLLAPSED_KEY, next ? '1' : '0')
    } catch {
      // Private mode: the choice lasts for this visit only.
    }
  }, [])

  const toggleCollapsed = useCallback(() => {
    if (focus === null) {
      setPreference(!preference)
    } else {
      setUnfolded((open) => !open)
    }
  }, [focus, preference, setPreference])

  const requestSearch = useCallback(() => {
    const desktop = isDesktop()
    if (desktop && focus !== null) {
      setUnfolded(true)
    } else if (desktop) {
      setPreference(false)
    } else {
      setMobileOpen(true)
    }
    setSearchRequest((previous) => ({ variant: desktop ? 'desktop' : 'mobile', n: (previous?.n ?? 0) + 1 }))
  }, [focus, setPreference])

  // Close the drawer when the window grows past the mobile layout.
  useEffect(() => {
    const query = window.matchMedia(DESKTOP_QUERY)
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) setMobileOpen(false)
    }
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  // ⌘K / Ctrl K: find a page. [ : fold the sidebar (desktop).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        requestSearch()
        return
      }
      const target = event.target as HTMLElement | null
      const typing = target?.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')
      if (typing || event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key === '[' && isDesktop()) {
        event.preventDefault()
        toggleCollapsed()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [requestSearch, toggleCollapsed])

  const value = useMemo(
    () => ({ collapsed, toggleCollapsed, focus, setFocus, mobileOpen, setMobileOpen, searchRequest, requestSearch }),
    [collapsed, toggleCollapsed, focus, mobileOpen, searchRequest, requestSearch],
  )

  return <ShellContext.Provider value={value}>{children}</ShellContext.Provider>
}

export function useShell(): ShellState {
  const shell = useContext(ShellContext)
  if (!shell) {
    throw new Error('useShell() used outside <ShellProvider>')
  }
  return shell
}
