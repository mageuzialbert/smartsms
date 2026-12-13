import { useState, type ReactNode } from 'react'
import { ChevronDown, SlidersHorizontal, X } from 'lucide-react'

import { TOOLBAR_BUTTON } from '@/components/toolbar-button'
import { ColumnsMenu } from '@/components/table-columns'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

export type ActiveFilter = { key: string; label: ReactNode; onRemove: () => void }

/**
 * The bar inside a table's glass panel: search on the left; on the right a
 * chip per active filter and one Filters button whose popover holds the
 * filter controls, then (in a DataTable) the Columns button. Filters still
 * apply at once (URL state), "Done" only closes the popover. With `inline`,
 * the filters sit in the bar instead.
 */
export function TableToolbar({
  search,
  chips = [],
  filters,
  moreFilters,
  moreHint,
  moreActiveCount = 0,
  onClearFilters,
  inline,
  actions,
}: {
  search?: ReactNode
  chips?: ActiveFilter[]
  /** The main filter controls (wrap each in FilterField when in the popover). */
  filters?: ReactNode
  /** Less used filters, folded under "More filters" in the popover. */
  moreFilters?: ReactNode
  /** What "More filters" holds, e.g. "Added by, shipping, method…". */
  moreHint?: string
  /** Active filters among `moreFilters`; the section starts open when there are any. */
  moreActiveCount?: number
  onClearFilters?: () => void
  /** Show `filters` in the bar itself (a page with one filter besides search). */
  inline?: boolean
  /** Buttons at the far right, e.g. an export menu. */
  actions?: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(moreActiveCount > 0)
  const count = chips.length
  const hasPopover = !inline && (filters || moreFilters)

  return (
    <div data-slot="table-toolbar" className="flex flex-wrap items-center gap-2 border-b border-line-soft px-4 py-3">
      {search && <div className="w-full min-w-0 sm:w-auto sm:flex-[0_1_380px]">{search}</div>}
      {inline && filters && <div className="flex flex-wrap items-center gap-2">{filters}</div>}
      <span className="hidden flex-1 sm:block" />
      {count > 0 && (
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {chips.map((chip) => (
            <ActiveFilterChip key={chip.key} label={chip.label} onRemove={chip.onRemove} />
          ))}
        </div>
      )}
      {hasPopover && (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              className={cn(TOOLBAR_BUTTON, 'ml-auto sm:ml-0')}
            >
              <SlidersHorizontal className="size-[15px]" />
              Filters
              {count > 0 && (
                <span data-slot="filters-count" className="inline-grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brand-600 px-1.5 text-caption font-bold text-primary-foreground tabular-nums">
                  {count}
                </span>
              )}
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" sideOffset={8} collisionPadding={12}
            className="max-h-(--radix-popover-content-available-height) w-[340px] max-w-[calc(100vw-24px)] overflow-y-auto overscroll-contain rounded-xl border-line bg-popover p-3.5 shadow-pop">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-body font-bold text-ink">Filters</h3>
              {count > 0 && onClearFilters && (
                <button type="button" className="text-meta font-medium text-brand-700 hover:underline" onClick={onClearFilters}>
                  Clear all
                </button>
              )}
            </div>
            <div className="grid gap-3">{filters}</div>
            {moreFilters && (
              <div className="mt-3 border-t border-line-soft pt-2">
                <button
                  type="button"
                  aria-expanded={moreOpen}
                  onClick={() => setMoreOpen((value) => !value)}
                  className="flex w-full items-center justify-between gap-2 py-1 text-left text-meta font-semibold text-ink-muted hover:text-ink"
                >
                  <span className="min-w-0 truncate">
                    More filters
                    {moreActiveCount > 0 ? (
                      <span className="ml-1.5 font-bold text-brand-700 tabular-nums">· {moreActiveCount}</span>
                    ) : (
                      moreHint && <span className="ml-1.5 font-normal text-ink-soft">{moreHint}</span>
                    )}
                  </span>
                  <ChevronDown className={cn('size-3.5 shrink-0 transition-transform', moreOpen && 'rotate-180')} />
                </button>
                {moreOpen && <div className="mt-2.5 grid gap-3 sm:grid-cols-2">{moreFilters}</div>}
              </div>
            )}
            <div className="mt-3.5 flex justify-end">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="h-8 rounded-md bg-primary px-3.5 text-body font-semibold text-primary-foreground hover:bg-brand-700"
              >
                Done
              </button>
            </div>
          </PopoverContent>
        </Popover>
      )}
      {/* Inside a DataTable: the Blade "Column visibility" button. */}
      <ColumnsMenu className={hasPopover ? undefined : 'ml-auto sm:ml-0'} />
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  )
}

/** A filter control with its label above it, full width (for the Filters popover). */
export function FilterField({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn('grid min-w-0 gap-1.5 [&_[data-slot=select-trigger]]:w-full [&>*:last-child]:w-full', className)}>
      <span className="text-caption font-semibold text-ink-muted">{label}</span>
      {children}
    </div>
  )
}

/** A short list of choices as pill toggles (payment status: Any, Paid, Due…). */
export function SegmentedFilter({
  label,
  value,
  options,
  allLabel = 'Any',
  onChange,
}: {
  label: string
  value: string | null
  options: { value: string; label: string }[]
  allLabel?: string
  onChange: (value: string | null) => void
}) {
  const choices = [{ value: null, label: allLabel }, ...options]
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {choices.map((choice) => {
        const on = choice.value === value
        return (
          <button
            key={choice.value ?? 'all'}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(choice.value)}
            className={cn(
              'h-7 rounded-full border px-3 text-meta font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/60',
              on
                ? 'border-brand-600/30 bg-brand-100 font-semibold text-brand-800'
                : 'border-line bg-card text-ink-muted hover:border-input hover:text-ink',
            )}
          >
            {choice.label}
          </button>
        )
      })}
    </div>
  )
}

/** One active filter, removable. */
export function ActiveFilterChip({ label, onRemove }: Omit<ActiveFilter, 'key'>) {
  const text = typeof label === 'string' ? label : 'this'
  return (
    <span
      data-slot="filter-chip"
      className="inline-flex h-7 max-w-64 items-center gap-1 rounded-full border border-brand-600/20 bg-brand-100 pr-1 pl-2.5 text-meta font-medium text-brand-800"
    >
      <span className="truncate">{label}</span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${text} filter`}
        className="inline-grid size-5 shrink-0 place-items-center rounded-full text-brand-700 hover:bg-card"
      >
        <X className="size-3" />
      </button>
    </span>
  )
}
