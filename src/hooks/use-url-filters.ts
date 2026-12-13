import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'

/**
 * Filter state kept in the URL query string, so filtered views survive a
 * reload, work with the back button and can be shared as links.
 */
export function useUrlFilters() {
  const [params, setParams] = useSearchParams()

  const get = useCallback((key: string) => params.get(key), [params])

  const getNumber = useCallback(
    (key: string) => {
      const value = params.get(key)
      const number = value === null ? NaN : Number(value)
      return Number.isFinite(number) && number > 0 ? number : null
    },
    [params],
  )

  /** Sets or clears keys. Changing any filter other than "page" goes back to page 1. */
  const set = useCallback(
    (changes: Record<string, string | number | null>) => {
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous)
          for (const [key, value] of Object.entries(changes)) {
            if (value === null || value === '') {
              next.delete(key)
            } else {
              next.set(key, String(value))
            }
          }
          if (!('page' in changes)) {
            next.delete('page')
          }
          return next
        },
        { replace: true },
      )
    },
    [setParams],
  )

  return { get, getNumber, set, page: getNumber('page') ?? 1 }
}

/** Text input value that updates the URL 300 ms after the user stops typing. */
export function useDebouncedSearch(urlValue: string, onCommit: (value: string) => void) {
  const [text, setText] = useState(urlValue)
  // When the URL changes from outside (back button, a link), show its value.
  const [syncedValue, setSyncedValue] = useState(urlValue)
  if (urlValue !== syncedValue) {
    setSyncedValue(urlValue)
    setText(urlValue)
  }

  useEffect(() => {
    if (text === urlValue) return
    const timer = window.setTimeout(() => onCommit(text.trim()), 300)
    return () => window.clearTimeout(timer)
  }, [text, urlValue, onCommit])

  return [text, setText] as const
}
