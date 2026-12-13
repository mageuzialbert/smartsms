import { useEffect, useState } from 'react'
import { isAxiosError } from 'axios'

/** Seconds the server asks us to wait after too many tries (Retry-After), or a minute. */
export function retryAfterSeconds(error: unknown): number {
  const header = isAxiosError(error) ? Number(error.response?.headers?.['retry-after']) : NaN
  return Number.isFinite(header) && header > 0 ? header : 60
}

export function formatWait(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

/**
 * "Too many tries": lock(error) starts the wait the server asked for;
 * secondsLeft counts it down and onEnd runs once it is over.
 */
export function useRetryLock(onEnd: () => void) {
  const [lockedUntil, setLockedUntil] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (lockedUntil === null) return
    const timer = window.setInterval(() => {
      const time = Date.now()
      setNow(time)
      if (time >= lockedUntil) {
        setLockedUntil(null)
        onEnd()
      }
    }, 1000)
    return () => window.clearInterval(timer)
  }, [lockedUntil, onEnd])

  const secondsLeft = lockedUntil === null ? 0 : Math.max(0, Math.ceil((lockedUntil - now) / 1000))

  return {
    secondsLeft,
    locked: secondsLeft > 0,
    lock: (error: unknown) => {
      const time = Date.now()
      setLockedUntil(time + retryAfterSeconds(error) * 1000)
      setNow(time)
    },
  }
}
