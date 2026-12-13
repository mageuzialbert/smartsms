import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

/** Kept on this device. index.html reads the same key before the first paint, so the page never flashes light. */
const STORAGE_KEY = 'sms.theme'
/** The browser bar takes each theme's canvas (index.css). */
const BAR_COLOR: Record<Theme, string> = { light: '#f6f6f4', dark: '#131312' }

const listeners = new Set<() => void>()
let current: Theme = document.documentElement.classList.contains('dark') ? 'dark' : 'light'

function apply(theme: Theme) {
  current = theme
  document.documentElement.classList.toggle('dark', theme === 'dark')
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR_COLOR[theme])
  listeners.forEach((listener) => listener())
}

/** The person's own choice, kept on this device. */
export function setTheme(theme: Theme) {
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Private mode: the choice lasts for this visit only.
  }
  apply(theme)
}

/** The platform default from the theme customizer: used only until the person picks a theme on this device. */
export function applyDefaultTheme(theme: Theme) {
  let saved: string | null = null
  try {
    saved = localStorage.getItem(STORAGE_KEY)
  } catch {
    // Private mode: nothing saved.
  }
  if (saved !== 'light' && saved !== 'dark' && theme !== current) apply(theme)
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, () => current)
}
