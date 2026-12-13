import type { ReactNode } from 'react'
import { ArrowDownNarrowWide, ArrowUpNarrowWide } from 'lucide-react'
import { flexRender, type Cell, type Table } from '@tanstack/react-table'

import { EmptyState, ErrorState } from '@/components/states'
import { columnName, isControlColumn } from '@/components/table-column-names'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

/**
 * A list on a phone: each row is a card. The first data column leads (beside
 * the row's checkbox and menu); the other visible columns follow as label
 * and value, two to a line (meta.wide takes the whole line). Sorting, which
 * the table does from its headers, is a select above the cards.
 */
export function DataCards<TData>({
  table,
  isLoading,
  error,
  onRetry,
  emptyTitle,
  emptyAction,
  onRowClick,
  rowClassName,
  opensRow,
}: {
  table: Table<TData>
  isLoading: boolean
  error?: unknown
  onRetry?: () => void
  emptyTitle: string
  emptyAction?: ReactNode
  onRowClick?: (row: TData) => void
  rowClassName?: (row: TData) => string | undefined
  opensRow: (row: HTMLElement, target: EventTarget | null) => boolean
}) {
  const rows = table.getRowModel().rows
  return (
    <>
      <SortBar table={table} />
      {isLoading ? (
        <ul aria-busy className="divide-y divide-line">
          {Array.from({ length: 5 }, (_, index) => (
            <li key={index} className="grid gap-2.5 px-4 py-4">
              <Skeleton className="h-4 w-2/3" />
              <div className="grid grid-cols-2 gap-3">
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-3.5 w-3/4" />
              </div>
            </li>
          ))}
        </ul>
      ) : error ? (
        <ErrorState error={error} onRetry={onRetry} />
      ) : rows.length === 0 ? (
        <EmptyState title={emptyTitle} action={emptyAction} />
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((row) => {
            const cells = row.getVisibleCells()
            const select = cells.find((cell) => cell.column.id === 'select')
            const actions = cells.find((cell) => cell.column.id === 'actions')
            const [lead, ...rest] = cells.filter((cell) => !isControlColumn(cell.column.id))
            return (
              <li
                key={row.id}
                className={cn('px-4 py-3.5', onRowClick && 'cursor-pointer active:bg-raised', rowClassName?.(row.original))}
                onClick={onRowClick ? (event) => opensRow(event.currentTarget, event.target) && onRowClick(row.original) : undefined}
              >
                <div className="flex items-start gap-3">
                  {select && <div className="pt-0.5">{render(select)}</div>}
                  <div className="min-w-0 flex-1 text-body [overflow-wrap:anywhere]">{lead && render(lead)}</div>
                  {actions && <div className="-my-1 -mr-2 shrink-0">{render(actions)}</div>}
                </div>
                {rest.length > 0 && (
                  <dl className={cn('mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2.5', select && 'pl-7')}>
                    {rest.map((cell) => {
                      const name = columnName(cell.column)
                      const meta = cell.column.columnDef.meta
                      return (
                        <div key={cell.id} className={cn('min-w-0', meta?.wide && 'col-span-2')}>
                          {name && <dt className="text-[0.6875rem] font-semibold tracking-wide text-ink-soft uppercase">{name}</dt>}
                          <dd className={cn('mt-0.5 min-w-0 text-body text-ink [overflow-wrap:anywhere]', meta?.numeric && 'tabular-nums')}>{render(cell)}</dd>
                        </div>
                      )
                    })}
                  </dl>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}

function render<TData>(cell: Cell<TData, unknown>) {
  return flexRender(cell.column.columnDef.cell, cell.getContext())
}

/** "Sort by [Joined] [↓]": the phone's stand-in for the sortable headers. */
function SortBar<TData>({ table }: { table: Table<TData> }) {
  const sortable = table
    .getVisibleLeafColumns()
    .filter((column) => column.columnDef.enableSorting === true || column.getCanSort())
    .map((column) => ({ column, name: columnName(column) }))
    .filter((item): item is { column: (typeof item)['column']; name: string } => item.name !== null)
  if (sortable.length === 0) return null

  const [current] = table.getState().sorting
  const active = sortable.find((item) => item.column.id === current?.id)
  const desc = current?.desc ?? false

  return (
    <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
      <span className="text-meta text-ink-muted">Sort by</span>
      <Select value={active?.column.id ?? ''} onValueChange={(id) => table.setSorting([{ id, desc: false }])}>
        <SelectTrigger size="sm" className="h-8 min-w-0 flex-1" aria-label="Sort by">
          <SelectValue placeholder="Default order" />
        </SelectTrigger>
        <SelectContent>
          {sortable.map((item) => (
            <SelectItem key={item.column.id} value={item.column.id}>
              {item.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="size-8 shrink-0"
        disabled={!active}
        aria-label={desc ? 'Descending; switch to ascending' : 'Ascending; switch to descending'}
        onClick={() => active && table.setSorting([{ id: active.column.id, desc: !desc }])}
      >
        {desc ? <ArrowDownNarrowWide /> : <ArrowUpNarrowWide />}
      </Button>
    </div>
  )
}
