import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

/** Type scale for table cells: the main fact of a row, and the detail under it. */
export const CELL_PRIMARY = 'text-body font-bold text-ink'
export const CELL_MUTED = 'text-meta text-ink-muted'

/** Two facts in one cell: the main one, and a muted detail below (date, phone, SKU). */
export function CellStack({ primary, secondary, className }: { primary: ReactNode; secondary?: ReactNode; className?: string }) {
  return (
    <div className={cn('min-w-0', className)}>
      <div className={cn('truncate', CELL_PRIMARY)}>{primary}</div>
      {secondary !== undefined && secondary !== null && secondary !== '' && <div className={cn('mt-0.5 truncate', CELL_MUTED)}>{secondary}</div>}
    </div>
  )
}

/** A line of a cell that is a button: underlined lightly, the click kept off the row. */
const CELL_LINK = 'mt-0.5 -mx-1 rounded px-1 text-left underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-ring/60'

/**
 * Money column: the total, with what is still owed in red below it.
 * `total` and `due` come formatted; `due` shows only when given. With
 * `onDueClick` the due line is a button (e.g. to the payments, to pay it),
 * and the click stays off the row.
 */
export function AmountCell({
  total,
  due,
  extra,
  onDueClick,
  dueLabel,
  onExtraClick,
  extraLabel,
}: {
  total: ReactNode
  due?: string | null
  extra?: ReactNode
  onDueClick?: () => void
  /** The button's accessible name, e.g. "Pay the due of PO2026/0012". */
  dueLabel?: string
  /** Makes the extra line a button too (e.g. a return's due to its payments). */
  onExtraClick?: () => void
  extraLabel?: string
}) {
  return (
    <div className="tabular-nums">
      <div className={CELL_PRIMARY}>{total}</div>
      {due &&
        (onDueClick ? (
          <button
            type="button"
            aria-label={dueLabel}
            onClick={(event) => {
              event.stopPropagation()
              onDueClick()
            }}
            className={cn(CELL_LINK, 'text-meta font-medium text-destructive decoration-destructive/30 hover:decoration-destructive')}
          >
            Due {due}
          </button>
        ) : (
          <div className="mt-0.5 text-meta font-medium text-destructive">Due {due}</div>
        ))}
      {extra &&
        (onExtraClick ? (
          <button
            type="button"
            aria-label={extraLabel}
            onClick={(event) => {
              event.stopPropagation()
              onExtraClick()
            }}
            className={cn(CELL_LINK, CELL_MUTED, 'block decoration-ink-muted/30 hover:text-ink hover:decoration-ink-muted')}
          >
            {extra}
          </button>
        ) : (
          <div className={cn('mt-0.5', CELL_MUTED)}>{extra}</div>
        ))}
    </div>
  )
}

/** Frame for a table that sits inside a dialog or card. */
export function InsetTable({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('overflow-x-auto rounded-lg border border-line bg-card', className)}>{children}</div>
}
