import { useMemo, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type RowData,
  type SortingState,
} from '@tanstack/react-table'

import { DataCards } from '@/components/data-cards'
import { pageList } from '@/components/page-list'
import { SortButton } from '@/components/sortable-head'
import { EmptyState, ErrorState } from '@/components/states'
import { TableColumnsContext, useColumnVisibility, useHideableColumns } from '@/components/table-columns'
import { TableToolbar } from '@/components/table-toolbar'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query'
import { cn } from '@/lib/utils'
import type { PageMeta } from '@/types/api'

declare module '@tanstack/react-table' {
  // Type parameters must match the library's declaration, even though unused here.
  interface ColumnMeta<TData extends RowData, TValue> {
    /** Right-align numbers. */
    numeric?: boolean
    className?: string
    /** The column's name in the Columns menu when its header is not plain text. */
    label?: string
    /** false keeps the column out of the Columns menu (select and actions columns are already out). */
    hideable?: boolean
    /** On a phone card, take the whole line (e.g. a message text). */
    wide?: boolean
  }
}

interface DataTableProps<TData> {
  columns: ColumnDef<TData>[]
  rows: TData[] | undefined
  meta: PageMeta | undefined
  isLoading: boolean
  /** True while a new page loads behind the current one. */
  isFetching?: boolean
  error?: unknown
  onRetry?: () => void
  onPageChange: (page: number) => void
  /** Server-side sorting. Column ids must match the API's sort keys. */
  sorting?: SortingState
  onSortingChange?: (sorting: SortingState) => void
  emptyTitle: string
  /** The next step under the empty message, e.g. "Clear filters". */
  emptyAction?: ReactNode
  getRowId: (row: TData) => string
  rowClassName?: (row: TData) => string | undefined
  /** Search and filters, shown inside the panel above the table (see TableToolbar). */
  toolbar?: ReactNode
  /**
   * Opens the row (its View action) on a click anywhere in the row. A mouse
   * shortcut only: the row's main cell must stay a real button or link.
   */
  onRowClick?: (row: TData) => void
  /** "Showing 1–25 of 1,284 sales". */
  itemNoun?: string
  /**
   * Where the hidden columns are remembered. Defaults to the page's path; give
   * one when a page shows several tables (views or tabs) with their own columns.
   */
  columnsKey?: string
}

/**
 * Whether a click on a row should open it: not when it hit one of the row's
 * own controls, and not when it came from a menu or dialog the row opened
 * (React bubbles portal clicks to the row, though they are outside it in the DOM).
 */
function opensRow(row: HTMLElement, target: EventTarget | null) {
  return (
    target instanceof Element &&
    row.contains(target) &&
    !target.closest('button, a, input, select, textarea, label, [role="menuitem"], [data-row-click-ignore]')
  )
}

/** Table backed by a paginated API list ({ data, meta }), on a glass panel. */
export function DataTable<TData>({
  columns,
  rows,
  meta,
  isLoading,
  isFetching,
  error,
  onRetry,
  onPageChange,
  sorting = [],
  onSortingChange,
  emptyTitle,
  emptyAction,
  getRowId,
  rowClassName,
  toolbar,
  onRowClick,
  itemNoun,
  columnsKey,
}: DataTableProps<TData>) {
  const { pathname } = useLocation()
  const phone = useMediaQuery(PHONE_QUERY)
  const [columnVisibility, setColumnVisibility] = useColumnVisibility(columnsKey ?? pathname)
  const table = useReactTable({
    data: rows ?? [],
    columns,
    getRowId,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    manualSorting: true,
    enableSortingRemoval: false,
    // Columns here have no accessor, so TanStack's auto direction would start every sort descending.
    sortDescFirst: false,
    state: { sorting, columnVisibility },
    onColumnVisibilityChange: setColumnVisibility,
    onSortingChange: (updater) => {
      const next = typeof updater === 'function' ? updater(sorting) : updater
      onSortingChange?.(next)
    },
  })

  const columnCount = table.getVisibleLeafColumns().length
  // A new value on each change re-renders the toolbar's Columns menu (the table object stays the same).
  const columnsContext = useMemo(() => ({ table: table as never, columnVisibility, columns }), [table, columnVisibility, columns])

  return (
    <div data-slot="data-table" className="glass-panel overflow-hidden rounded-xl">
      <TableColumnsContext.Provider value={columnsContext}>
        {toolbar ?? <ColumnsOnlyToolbar />}
      </TableColumnsContext.Provider>
      {phone ? (
        <div className={cn('transition-opacity', isFetching && !isLoading && 'opacity-60')}>
          <DataCards
            table={table}
            isLoading={isLoading}
            error={error}
            onRetry={onRetry}
            emptyTitle={emptyTitle}
            emptyAction={emptyAction}
            onRowClick={onRowClick}
            rowClassName={rowClassName}
            opensRow={opensRow}
          />
        </div>
      ) : (
        <div className={cn('overflow-x-auto transition-opacity', isFetching && !isLoading && 'opacity-60')}>
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => {
                    const numeric = header.column.columnDef.meta?.numeric
                    const sorted = header.column.getIsSorted()
                    const label = flexRender(header.column.columnDef.header, header.getContext())
                    // The list columns are id + cell with no accessor, and TanStack's getCanSort() is false
                    // without one; an explicit enableSorting: true is what marks a server-sorted column.
                    const sortable = header.column.columnDef.enableSorting === true || header.column.getCanSort()
                    return (
                      <TableHead
                        key={header.id}
                        className={cn(numeric && 'text-right', sorted && 'text-ink', header.column.columnDef.meta?.className)}
                        aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}
                      >
                        {sortable ? (
                          // Not getToggleSortingHandler(): it checks getCanSort() again and does nothing.
                          <SortButton sorted={sorted} numeric={numeric} onClick={() => header.column.toggleSorting(undefined, false)}>
                            {label}
                          </SortButton>
                        ) : (
                          label
                        )}
                      </TableHead>
                    )
                  })}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 8 }, (_, index) => (
                  <TableRow key={index} className="hover:bg-transparent">
                    {Array.from({ length: columnCount }, (_, cell) => (
                      <TableCell key={cell}>
                        <Skeleton className="h-4 w-full max-w-40" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : error ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={columnCount}>
                    <ErrorState error={error} onRetry={onRetry} />
                  </TableCell>
                </TableRow>
              ) : table.getRowModel().rows.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={columnCount}>
                    <EmptyState title={emptyTitle} action={emptyAction} />
                  </TableCell>
                </TableRow>
              ) : (
                table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    className={cn(onRowClick && 'cursor-pointer', rowClassName?.(row.original))}
                    onClick={onRowClick ? (event) => opensRow(event.currentTarget, event.target) && onRowClick(row.original) : undefined}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell
                        key={cell.id}
                        className={cn(cell.column.columnDef.meta?.numeric && 'text-right tabular-nums', cell.column.columnDef.meta?.className)}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}
      {meta && meta.total > 0 && <Pagination meta={meta} onPageChange={onPageChange} itemNoun={itemNoun} />}
    </div>
  )
}

/** A table without a toolbar still gets a bar for its Columns button, when it has one. */
function ColumnsOnlyToolbar() {
  return useHideableColumns() ? <TableToolbar /> : null
}

const PAGE_BUTTON =
  'inline-grid h-8 min-w-8 place-items-center rounded-md border border-transparent px-1.5 text-meta font-medium text-ink-muted tabular-nums transition-colors outline-none hover:border-line hover:bg-raised hover:text-ink focus-visible:ring-2 focus-visible:ring-ring/60 disabled:pointer-events-none disabled:opacity-35'

/** "Showing 1–25 of 1,284" and `‹ 1 2 3 … 52 ›`. */
export function Pagination({ meta, onPageChange, itemNoun }: { meta: PageMeta; onPageChange: (page: number) => void; itemNoun?: string }) {
  const first = (meta.current_page - 1) * meta.per_page + 1
  const last = Math.min(meta.current_page * meta.per_page, meta.total)
  const count = new Intl.NumberFormat('en').format
  const current = meta.current_page

  return (
    <div data-slot="pagination" className="flex items-center justify-between gap-3 border-t border-line px-5 py-2.5 text-meta text-ink-muted">
      <span className="tabular-nums">
        Showing <b className="font-semibold text-ink">{count(first)}–{count(last)}</b> of <b className="font-semibold text-ink">{count(meta.total)}</b>
        {itemNoun ? ` ${itemNoun}` : ''}
      </span>
      {meta.last_page > 1 && (
        <nav aria-label="Pages" className="flex items-center gap-0.5">
          <button type="button" className={PAGE_BUTTON} disabled={current <= 1} onClick={() => onPageChange(current - 1)} aria-label="Previous page">
            <ChevronLeft className="size-3.5" />
          </button>
          {/* Phones: just "3 / 52". */}
          <span className="px-1.5 tabular-nums sm:hidden">
            {current} / {meta.last_page}
          </span>
          {pageList(current, meta.last_page).map((page, index) =>
            page === 'gap' ? (
              <span key={`gap-${index}`} className="hidden w-5 text-center text-ink-soft sm:inline" aria-hidden>
                …
              </span>
            ) : (
              <button
                key={page}
                type="button"
                onClick={() => onPageChange(page)}
                aria-label={`Page ${page}`}
                aria-current={page === current ? 'page' : undefined}
                className={cn(
                  PAGE_BUTTON,
                  'hidden sm:inline-grid',
                  page === current && 'border-transparent bg-brand-600 font-semibold text-primary-foreground shadow-glass-btn hover:border-transparent hover:bg-brand-600 hover:text-primary-foreground',
                )}
              >
                {page}
              </button>
            ),
          )}
          <button type="button" className={PAGE_BUTTON} disabled={current >= meta.last_page} onClick={() => onPageChange(current + 1)} aria-label="Next page">
            <ChevronRight className="size-3.5" />
          </button>
        </nav>
      )}
    </div>
  )
}
