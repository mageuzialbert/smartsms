import type { ReactNode } from 'react'
import { Check } from 'lucide-react'

import { cn } from '@/lib/utils'

/*
 * Numbered steps: the sand number badge, a step of a vertical list (Import
 * products, Import sales) and a row of page steps (Invoice setup).
 */

/** The round step number; a tick once the step is done. */
export function StepNumber({ number, state = 'current', className }: { number: number; state?: 'current' | 'done' | 'upcoming'; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-8 shrink-0 items-center justify-center rounded-full text-body font-bold tabular-nums ring-1',
        state === 'current' && 'bg-brand-100 text-brand-800 ring-brand-600/15',
        state === 'done' && 'bg-brand-600 text-primary-foreground ring-brand-600',
        state === 'upcoming' && 'bg-surface text-ink-soft ring-line',
        className,
      )}
    >
      {state === 'done' ? <Check className="size-4" /> : number}
    </span>
  )
}

/** One step of a numbered list (`<ol>`): number, title, then what to do. */
export function Step({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3.5 py-5 first:pt-0 last:pb-0">
      <StepNumber number={number} />
      <div className="grid min-w-0 gap-3">
        <h2 className="text-title leading-8 font-bold text-ink">{title}</h2>
        {children}
      </div>
    </li>
  )
}

export interface PageStep {
  title: string
  /** Short line under the title; hidden on phones. */
  hint?: string
  state: 'current' | 'done' | 'upcoming'
  /** Leave out to show the step as plain text. */
  onSelect?: () => void
}

/** The steps of a page, side by side: number, title and hint; the current one is marked for screen readers. */
export function Stepper({ steps, label, className }: { steps: PageStep[]; label: string; className?: string }) {
  return (
    <nav aria-label={label} className={className}>
      <ol className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {steps.map((step, index) => {
          const body = (
            <>
              <StepNumber number={index + 1} state={step.state} />
              <span className="grid min-w-0 text-left">
                <span className={cn('text-emphasis leading-tight font-bold', step.state === 'upcoming' ? 'text-ink-muted' : 'text-ink')}>{step.title}</span>
                {step.hint && <span className="hidden text-meta text-ink-soft sm:block">{step.hint}</span>}
              </span>
            </>
          )
          return (
            <li key={step.title} className="flex min-w-0 items-center gap-3">
              {index > 0 && <span aria-hidden className="h-px w-6 shrink-0 bg-line sm:w-10" />}
              {step.onSelect ? (
                <button
                  type="button"
                  onClick={step.onSelect}
                  aria-current={step.state === 'current' ? 'step' : undefined}
                  className="flex min-w-0 items-center gap-2.5 rounded-xl py-1 pr-2 outline-none hover:opacity-90 focus-visible:ring-4 focus-visible:ring-brand-600/15"
                >
                  {body}
                </button>
              ) : (
                <span aria-current={step.state === 'current' ? 'step' : undefined} className="flex min-w-0 items-center gap-2.5 py-1 pr-2">
                  {body}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
