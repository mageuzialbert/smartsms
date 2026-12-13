import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'
import type { ColumnDef } from '@tanstack/react-table'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'

/**
 * Ticked rows for a table's bulk actions. The ticks belong to one view
 * (`viewKey`: the filters and page) and only rows still on screen count, so
 * a filter change or a deleted row never leaves a hidden tick behind.
 */
export function useRowSelection(viewKey: string, visibleIds: string[]) {
  const [selection, setSelection] = useState<{ view: string; ids: string[] }>({ view: viewKey, ids: [] })
  const selected = useMemo(() => {
    if (selection.view !== viewKey) return []
    const onPage = new Set(visibleIds)
    return selection.ids.filter((id) => onPage.has(id))
  }, [selection, viewKey, visibleIds])
  const setSelected = useCallback((ids: string[]) => setSelection({ view: viewKey, ids }), [viewKey])
  const clear = useCallback(() => setSelected([]), [setSelected])
  return { selected, setSelected, clear }
}

/** The tick column; the header box ticks or clears every row on the page. */
export function selectColumn<T>({
  rows,
  getId,
  getLabel,
  selected,
  onChange,
  noun,
}: {
  rows: T[]
  getId: (row: T) => string
  getLabel: (row: T) => string
  selected: string[]
  onChange: (ids: string[]) => void
  /** "contacts", for the header box's name. */
  noun: string
}): ColumnDef<T> {
  const ticked = new Set(selected)
  const all = rows.length > 0 && rows.every((row) => ticked.has(getId(row)))
  const some = rows.some((row) => ticked.has(getId(row)))
  return {
    id: 'select',
    header: () => (
      <Checkbox
        aria-label={`Select every ${noun.replace(/s$/, '')} on this page`}
        className="bg-surface"
        checked={all ? true : some ? 'indeterminate' : false}
        disabled={rows.length === 0}
        onCheckedChange={(checked) => onChange(checked === true ? rows.map(getId) : [])}
      />
    ),
    enableSorting: false,
    meta: { className: 'w-0 pr-0', hideable: false },
    cell: ({ row: { original } }) => {
      const id = getId(original)
      return (
        // A label around the box gives it a larger target; clicks on it do not open the row.
        <label className="-m-2 flex cursor-pointer p-2">
          <Checkbox
            aria-label={`Select ${getLabel(original)}`}
            className="bg-surface"
            checked={ticked.has(id)}
            onCheckedChange={(checked) => onChange(checked === true ? [...selected, id] : selected.filter((other) => other !== id))}
          />
        </label>
      )
    },
  }
}

/** The bar over a table while rows are ticked: the count, Clear, and the bulk actions. */
export function BulkBar({ count, noun, onClear, children }: { count: number; noun: string; onClear: () => void; children: ReactNode }) {
  return (
    <div
      role="region"
      aria-label={`Selected ${noun}`}
      data-slot="bulk-bar"
      className="flex flex-wrap items-center gap-2 border-b border-line-soft bg-brand-50/70 px-4 py-2"
    >
      <span className="text-body font-bold text-ink tabular-nums" aria-live="polite">
        {count} selected
      </span>
      <Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-ink-muted hover:text-ink" onClick={onClear}>
        <X />
        Clear
      </Button>
      <span className="flex-1" />
      <div className="flex flex-wrap items-center gap-1.5">{children}</div>
    </div>
  )
}
