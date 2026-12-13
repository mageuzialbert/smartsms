import type { ReactNode } from 'react'
import { AlertTriangle, Inbox, RotateCw, ShieldAlert } from 'lucide-react'

import { LogoLoader } from '@/components/brand-mark'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { describeError } from '@/lib/api'
import { cn } from '@/lib/utils'

/** Small inline empty state for tables and cards, with the next step when there is one. */
export function EmptyState({ title, action, className }: { title: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-2 py-10 text-center', className)}>
      <Inbox className="size-6 text-muted-foreground/70" aria-hidden />
      <p className="text-sm text-muted-foreground">{title}</p>
      {action && <div className="mt-1 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  )
}

/** Inline error with a retry button; no retry when access is denied, since retrying cannot help. */
export function ErrorState({
  error,
  onRetry,
  className,
}: {
  error: unknown
  onRetry?: () => void
  className?: string
}) {
  const { status, message } = describeError(error)
  const denied = status === 403
  return (
    <div className={cn('flex flex-col items-center justify-center gap-3 py-10 text-center', className)}>
      {denied ? (
        <ShieldAlert className="size-6 text-muted-foreground" aria-hidden />
      ) : (
        <AlertTriangle className="size-6 text-destructive" aria-hidden />
      )}
      <p className="max-w-sm text-sm text-muted-foreground">{message}</p>
      {onRetry && !denied && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RotateCw />
          Try again
        </Button>
      )}
    </div>
  )
}

export function FullPageMessage({ children }: { children: ReactNode }) {
  return <div className="flex min-h-svh items-center justify-center bg-background p-6">{children}</div>
}

/** Whole-screen loading (opening the app, checking the session): the logo with the ring turning round it. */
export function FullPageSpinner() {
  return (
    <FullPageMessage>
      <div role="status" className="flex flex-col items-center gap-5 text-center">
        <LogoLoader />
        <p className="text-title font-semibold text-ink">Loading your workspace…</p>
      </div>
    </FullPageMessage>
  )
}

/** Loading inside a page, card or dialog: a smaller logo loader with what is being fetched. */
export function SectionLoader({ label = 'Loading…', className }: { label?: string; className?: string }) {
  return (
    <div role="status" className={cn('flex flex-col items-center justify-center gap-2.5 py-12 text-center', className)}>
      <LogoLoader size="section" />
      <p className="text-body font-medium text-ink-muted">{label}</p>
    </div>
  )
}

/**
 * A page's content while it loads: grey shapes where the panels will be, so
 * the page does not jump when they arrive. `dashboard` draws tiles and a
 * chart; `form` (the default) a couple of field panels.
 */
export function PageSkeleton({ variant = 'form' }: { variant?: 'form' | 'dashboard' }) {
  return (
    <div role="status" aria-label="Loading" className="grid gap-4">
      {variant === 'dashboard' ? (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            {[0, 1, 2].map((key) => (
              <div key={key} className="glass-panel grid gap-3 rounded-xl p-5">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-7 w-32" />
                <Skeleton className="h-3 w-40" />
              </div>
            ))}
          </div>
          <div className="glass-panel grid gap-4 rounded-xl p-5">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-56 w-full" />
          </div>
        </>
      ) : (
        [0, 1].map((key) => (
          <div key={key} className="glass-panel grid gap-5 rounded-xl p-5 md:p-6">
            <div className="flex items-center gap-3">
              <Skeleton className="size-9 rounded-xl" />
              <Skeleton className="h-4 w-40" />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {[0, 1, 2, 3].map((field) => (
                <div key={field} className="grid gap-2">
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  )
}
