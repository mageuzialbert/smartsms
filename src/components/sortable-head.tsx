import { useMemo, useState, type ComponentProps, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'

import { TableHead } from '@/components/ui/table'
import { cn } from '@/lib/utils'

export type SortDirection = 'asc' | 'desc'

/**
 * The header's sort button: the label with ↑, ↓ or a faint ↕. Shared by
 * DataTable (server sorting) and the hand-made tables (useSortedRows), so
 * every table's arrows look and behave the same.
 */
export function SortButton({
  sorted,
  numeric,
  onClick,
  children,
}: {
  sorted: SortDirection | false
  /** Right-aligned column: the arrow goes on the left. */
  numeric?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn('group/sort inline-flex items-center gap-1 uppercase hover:text-ink', numeric && 'flex-row-reverse')}
    >
      {children}
      {sorted === 'asc' ? (
        <ArrowUp className="size-3 text-brand-600" />
      ) : sorted === 'desc' ? (
        <ArrowDown className="size-3 text-brand-600" />
      ) : (
        <ArrowUpDown className="size-3 opacity-45 group-hover/sort:opacity-90" />
      )}
    </button>
  )
}

type SortValue = string | number | boolean | Date | null | undefined

/** How to read each sortable column from a row: a number, text, date or nothing. */
export type SortAccessors<TRow> = Record<string, (row: TRow) => SortValue>

const text = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

function compareValues(a: SortValue, b: SortValue) {
  const av = a instanceof Date ? a.getTime() : typeof a === 'boolean' ? Number(a) : a
  const bv = b instanceof Date ? b.getTime() : typeof b === 'boolean' ? Number(b) : b
  if (typeof av === 'number' && typeof bv === 'number') return av - bv
  return text.compare(String(av), String(bv))
}

const empty = (value: SortValue) => value === null || value === undefined || value === '' || (typeof value === 'number' && Number.isNaN(value))

/**
 * Sorting in the browser for a table that already holds all its rows (a
 * sale's lines, a register's payments). A header click sorts up, the second
 * down, the third goes back to the rows' own order. Rows without a value
 * stay last both ways. Totals and footer rows are not part of `rows`, so
 * they stay where they are.
 */
export function useSortedRows<TRow>(rows: readonly TRow[] | null | undefined, accessors: SortAccessors<TRow>, initial?: { key: string; direction: SortDirection }) {
  const [sort, setSort] = useState<{ key: string; direction: SortDirection } | null>(initial ?? null)

  const sorted = useMemo(() => {
    const list = rows ? [...rows] : []
    const read = sort ? accessors[sort.key] : undefined
    if (!sort || !read) return list
    const sign = sort.direction === 'asc' ? 1 : -1
    // Index as the last tie-break keeps equal rows in their own order (a stable sort).
    return list
      .map((row, index) => ({ row, index, value: read(row) }))
      .sort((a, b) => {
        const ae = empty(a.value)
        const be = empty(b.value)
        if (ae || be) return ae && be ? a.index - b.index : ae ? 1 : -1
        return sign * compareValues(a.value, b.value) || a.index - b.index
      })
      .map((item) => item.row)
    // accessors is a fresh object each render; the sort key and rows are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, sort])

  const toggle = (key: string) =>
    setSort((current) =>
      current?.key !== key ? { key, direction: 'asc' } : current.direction === 'asc' ? { key, direction: 'desc' } : (initial ?? null),
    )

  const directionOf = (key: string): SortDirection | false => (sort?.key === key ? sort.direction : false)

  return { rows: sorted, sort, toggle, directionOf }
}

/**
 * A TableHead whose label sorts the table (see useSortedRows):
 * `<SortableHead sort={sorting} column="qty" numeric>Qty</SortableHead>`.
 */
export function SortableHead({
  sort,
  column,
  numeric,
  className,
  children,
  ...props
}: Omit<ComponentProps<typeof TableHead>, 'children'> & {
  sort: Pick<ReturnType<typeof useSortedRows<never>>, 'toggle' | 'directionOf'>
  column: string
  numeric?: boolean
  children: ReactNode
}) {
  const direction = sort.directionOf(column)
  return (
    <TableHead
      {...props}
      className={cn(numeric && 'text-right', direction && 'text-ink', className)}
      aria-sort={direction === 'asc' ? 'ascending' : direction === 'desc' ? 'descending' : undefined}
    >
      <SortButton sorted={direction} numeric={numeric} onClick={() => sort.toggle(column)}>
        {children}
      </SortButton>
    </TableHead>
  )
}
