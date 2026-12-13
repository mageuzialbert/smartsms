import { useCallback, useSyncExternalStore } from 'react'

/** Whether a CSS media query matches, right from the first render (no flash of the wide layout on a phone). */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query)
      list.addEventListener('change', onChange)
      return () => list.removeEventListener('change', onChange)
    },
    [query],
  )
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false)
}

/** Below the md breakpoint (768px), where lists show as cards. */
export const PHONE_QUERY = '(max-width: 767px)'
