import { createContext, useCallback, useContext, useState } from 'react'
import { Columns3 } from 'lucide-react'
import type { Column, Table, VisibilityState } from '@tanstack/react-table'

import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useSession } from '@/features/auth/session'
import { isControlColumn } from '@/components/table-column-names'
import { TOOLBAR_BUTTON } from '@/components/toolbar-button'
import { cn } from '@/lib/utils'

/**
 * The table a TableToolbar sits in, so the toolbar can show its Columns
 * button. Provided by DataTable; null for hand-made tables. The table
 * instance never changes, so the value is a new object on each visibility
 * change: that is what re-renders the menu.
 */
export const TableColumnsContext = createContext<{ table: Table<unknown>; columnVisibility: VisibilityState; columns: unknown } | null>(null)


/** The column's name in the Columns menu, or null when it cannot be hidden. */
function columnLabel<TData>(column: Column<TData, unknown>): string | null {
  const { meta, header } = column.columnDef
  if (meta?.hideable === false || isControlColumn(column.id)) {
    return null
  }
  if (meta?.label) {
    return meta.label
  }
  return typeof header === 'string' && header.trim() !== '' ? header : null
}

function readHidden(key: string): VisibilityState {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(stored) ? Object.fromEntries(stored.filter((id) => typeof id === 'string').map((id) => [id, false])) : {}
  } catch {
    return {}
  }
}

/**
 * Column visibility for one table, kept in this browser per user and table
 * (the Blade tables forgot it on reload; here a hidden column stays hidden).
 * `tableKey` defaults to the page's path.
 */
export function useColumnVisibility(tableKey: string) {
  const session = useSession()
  const storageKey = `table-columns:${session.user.id}:${tableKey}`
  const [state, setState] = useState(() => ({ key: storageKey, visibility: readHidden(storageKey) }))
  if (state.key !== storageKey) {
    // The same table on another route (customers to suppliers): load that route's columns.
    setState({ key: storageKey, visibility: readHidden(storageKey) })
  }
  const visibility = state.key === storageKey ? state.visibility : {}

  const setVisibility = useCallback(
    (updater: VisibilityState | ((old: VisibilityState) => VisibilityState)) => {
      setState((current) => {
        const old = current.key === storageKey ? current.visibility : readHidden(storageKey)
        const next = typeof updater === 'function' ? updater(old) : updater
        const hidden = Object.keys(next).filter((id) => next[id] === false)
        try {
          if (hidden.length > 0) {
            localStorage.setItem(storageKey, JSON.stringify(hidden))
          } else {
            localStorage.removeItem(storageKey)
          }
        } catch {
          // Storage full or blocked: the choice still holds until the page reloads.
        }
        return { key: storageKey, visibility: next }
      })
    },
    [storageKey],
  )

  return [visibility, setVisibility] as const
}

/**
 * The surrounding table's hideable columns, or null when there is no Columns
 * button: outside a DataTable, or with fewer than two.
 */
export function useHideableColumns() {
  const table = useContext(TableColumnsContext)?.table
  if (!table) {
    return null
  }
  const entries = table.getAllLeafColumns().flatMap((column) => {
    const label = columnLabel(column)
    return label ? [{ column, label }] : []
  })
  return entries.length < 2 ? null : { table, entries }
}

/** The toolbar's "Columns" button: a checklist of the table's columns, as the Blade tables' "Column visibility" button. */
export function ColumnsMenu({ className }: { className?: string }) {
  const hideable = useHideableColumns()
  if (!hideable) {
    return null
  }
  const { table, entries } = hideable

  const hiddenCount = entries.filter(({ column }) => !column.getIsVisible()).length
  const shownCount = entries.length - hiddenCount

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={hiddenCount > 0 ? `Column visibility, ${hiddenCount} hidden` : 'Column visibility'}
          title="Column visibility"
          className={cn(TOOLBAR_BUTTON, className)}
        >
          <Columns3 className="size-[15px]" />
          Columns
          {hiddenCount > 0 && (
            <span
              data-slot="columns-hidden-count"
              className="inline-grid h-[18px] min-w-[18px] place-items-center rounded-full bg-ink-muted/15 px-1.5 text-caption font-bold text-ink-muted tabular-nums"
            >
              {hiddenCount}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        collisionPadding={12}
        className="max-h-(--radix-dropdown-menu-content-available-height) w-[240px] overflow-y-auto rounded-lg border-line bg-popover p-1 shadow-pop"
      >
        <DropdownMenuLabel className="px-2 pt-1.5 pb-1 text-caption font-bold tracking-[.08em] text-ink-soft uppercase">Show columns</DropdownMenuLabel>
        {entries.map(({ column, label }) => {
          const visible = column.getIsVisible()
          return (
            <DropdownMenuCheckboxItem
              key={column.id}
              checked={visible}
              // Keep at least one data column on screen.
              disabled={visible && shownCount === 1}
              // Stay open, as the Blade list did, to toggle several in a row.
              onSelect={(event) => event.preventDefault()}
              onCheckedChange={(checked) => column.toggleVisibility(checked === true)}
              className="rounded-[7px] py-1.5 pr-2 text-body text-ink focus:bg-brand-100 focus:text-ink [&_svg]:text-brand-700"
            >
              {label}
            </DropdownMenuCheckboxItem>
          )
        })}
        <DropdownMenuSeparator className="mx-0.5 my-1 bg-line-soft" />
        <DropdownMenuItem
          disabled={hiddenCount === 0}
          onSelect={(event) => {
            event.preventDefault()
            table.setColumnVisibility({})
          }}
          className="rounded-[7px] px-2 py-1.5 text-body text-ink focus:bg-brand-100 focus:text-ink"
        >
          Show all columns
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
