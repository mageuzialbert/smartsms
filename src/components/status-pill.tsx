import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

export type StatusTone = 'success' | 'warning' | 'brand' | 'danger' | 'neutral' | 'info'

const TONES: Record<StatusTone, string> = {
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  brand: 'bg-brand-100 text-brand-800 shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--brand-600)_14%,transparent)]',
  danger: 'bg-destructive-soft text-destructive',
  neutral: 'bg-ink-muted/10 text-ink-muted',
  info: 'bg-info-soft text-info',
}

const SIZES = {
  // A status: dot and label.
  md: 'h-[22px] gap-1.5 pr-2.5 pl-2 text-meta before:size-1.5 before:rounded-full before:bg-current before:opacity-85 before:content-[""]',
  // A small tag beside a name (Inactive, Subscription): no dot.
  sm: 'h-[18px] px-1.5 text-caption',
}

/**
 * Soft pill for a status. With `onClick` it is a button (the payment status
 * opens the payments, as Blade's status label does); `label` is then its
 * accessible name.
 */
export function StatusPill({
  tone,
  children,
  onClick,
  label,
  size = 'md',
  className,
}: {
  tone: StatusTone
  children: ReactNode
  onClick?: () => void
  label?: string
  size?: 'md' | 'sm'
  className?: string
}) {
  const classes = cn(
    'inline-flex w-fit shrink-0 items-center rounded-full leading-none font-semibold whitespace-nowrap',
    SIZES[size],
    TONES[tone],
    className,
  )
  if (!onClick) {
    return (
      <span data-slot="status-pill" className={classes}>
        {children}
      </span>
    )
  }
  return (
    <button
      type="button"
      data-slot="status-pill"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        classes,
        'cursor-pointer transition-[box-shadow,transform] hover:ring-2 hover:ring-current/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 active:scale-[.97]',
      )}
    >
      {children}
    </button>
  )
}

/** The word beside an on/off switch ("Active", "Off"): plain text, as the switch already shows the state. */
export function SwitchLabel({ on, children }: { on: boolean; children: ReactNode }) {
  return <span className={cn('min-w-14 text-meta font-medium', on ? 'text-ink' : 'text-ink-soft')}>{children}</span>
}
