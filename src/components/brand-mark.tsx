import type * as React from 'react'

import { brand } from '@/config/brand'
import { cn } from '@/lib/utils'

/**
 * The logo mark alone, in one colour for the brand tile: white on the sand
 * fill, dark on the lighter sand of the dark theme (as primary-foreground).
 */
export function BrandLogo({ className }: { className?: string }) {
  return (
    <img
      src={brand.logo}
      alt=""
      aria-hidden
      draggable={false}
      className={cn('object-contain brightness-0 invert dark:invert-0', className)}
    />
  )
}

/** The logo tile: the mark on the brand fill. Square with rounded corners, or a circle. */
export function BrandMark({
  className,
  style,
  round = false,
}: {
  className?: string
  style?: React.CSSProperties
  round?: boolean
}) {
  return (
    <span
      aria-hidden
      style={style}
      className={cn(
        'flex shrink-0 items-center justify-center bg-brand-600',
        round ? 'rounded-full' : 'rounded-lg',
        className,
      )}
    >
      <BrandLogo className="size-[58%]" />
    </span>
  )
}

const LOADER_SIZES = {
  page: { box: 112, mark: 76, stroke: 4 },
  section: { box: 56, mark: 38, stroke: 3 },
} as const

/**
 * The logo tile in a circle with a ring turning around it, for screens and
 * sections that are fetching. Decorative: the caller gives the status text.
 * With reduced motion the ring stands still and the tile pulses instead.
 */
export function LogoLoader({ size = 'page', className }: { size?: keyof typeof LOADER_SIZES; className?: string }) {
  const { box, mark, stroke } = LOADER_SIZES[size]
  const r = (box - stroke) / 2
  const circumference = 2 * Math.PI * r

  return (
    <span
      aria-hidden
      className={cn('relative flex shrink-0 items-center justify-center', className)}
      style={{ width: box, height: box }}
    >
      <svg
        viewBox={`0 0 ${box} ${box}`}
        className="absolute inset-0 size-full motion-safe:animate-spin motion-safe:[animation-duration:1.1s]"
      >
        <circle cx={box / 2} cy={box / 2} r={r} fill="none" className="stroke-line" strokeWidth={stroke} />
        <circle
          cx={box / 2}
          cy={box / 2}
          r={r}
          fill="none"
          className="stroke-brand-600"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${circumference * 0.28} ${circumference}`}
        />
      </svg>
      <BrandMark round className="motion-reduce:animate-pulse" style={{ width: mark, height: mark }} />
    </span>
  )
}
