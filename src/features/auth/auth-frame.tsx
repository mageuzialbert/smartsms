import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

import { BrandMark } from '@/components/brand-mark'
import { brand } from '@/config/brand'
import { cn } from '@/lib/utils'

/**
 * The frame the signed-out pages share (sign in, forgot password, reset
 * password): the brand above one card, an optional line below it.
 */
export function AuthFrame({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-background px-4 py-10">
      <div className="flex items-center gap-2.5">
        <BrandMark className="size-10" />
        <div className="min-w-0">
          <p className="text-title font-semibold tracking-tight text-ink">{brand.name}</p>
          <p className="text-meta text-ink-soft">{brand.tagline}</p>
        </div>
      </div>
      {children}
      {footer}
    </div>
  )
}

/** The card itself: the same width, padding and gaps on every signed-out page. */
export const AUTH_CARD_CLASS = 'glass-panel grid w-full max-w-[380px] gap-[18px] rounded-xl p-6'

/** A text link in the frame's colours. */
export const AUTH_LINK_CLASS =
  'rounded-sm font-medium text-brand-700 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'

type Tone = 'danger' | 'warning' | 'info' | 'success'

export interface Notice {
  tone: Tone
  icon: LucideIcon
  text: ReactNode
}

const TONES: Record<Tone, string> = {
  danger: 'border-destructive/30 bg-destructive-soft text-destructive',
  warning: 'border-warning/30 bg-warning-soft text-warning',
  info: 'border-info/25 bg-info-soft text-info',
  success: 'border-success/30 bg-success-soft text-success',
}

export function NoticeBox({ notice }: { notice: Notice }) {
  const Icon = notice.icon
  return (
    <div
      role={notice.tone === 'info' || notice.tone === 'success' ? 'status' : 'alert'}
      className={cn('flex gap-2.5 rounded-lg border px-3 py-2.5 text-body leading-snug', TONES[notice.tone])}
    >
      <Icon className="mt-px size-4 shrink-0" aria-hidden />
      <span>{notice.text}</span>
    </div>
  )
}
