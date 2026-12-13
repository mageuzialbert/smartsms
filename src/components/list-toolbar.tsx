import type { ReactNode } from 'react'

import { FilterSelect, SearchInput } from '@/components/filter-select'
import { TableToolbar } from '@/components/table-toolbar'
import { Input } from '@/components/ui/input'
import type { useListState } from '@/hooks/use-list-state'
import { formatDate } from '@/lib/format'

export interface ListFilter {
  key: string
  label: string
  allLabel: string
  options: { value: string; label: string }[]
}

/** A list's search box and its select filters, with a chip per active filter. */
export function ListToolbar({
  list,
  placeholder,
  filters = [],
  dates = false,
  extra,
  actions,
}: {
  list: ReturnType<typeof useListState>
  placeholder: string
  filters?: ListFilter[]
  /** A From/To date range kept in the list's date_from and date_to filters. */
  dates?: boolean
  /** More filter controls after the selects. */
  extra?: ReactNode
  actions?: ReactNode
}) {
  const chips: { key: string; label: string; onRemove: () => void }[] = filters.flatMap((filter) => {
    const value = list.values[filter.key]
    const option = filter.options.find((item) => item.value === value)
    return option ? [{ key: filter.key, label: option.label, onRemove: () => list.setFilter(filter.key, null) }] : []
  })
  if (dates) {
    for (const [key, word] of [
      ['date_from', 'From'],
      ['date_to', 'To'],
    ] as const) {
      const value = list.values[key]
      if (value) chips.push({ key, label: `${word} ${formatDate(value)}`, onRemove: () => list.setFilter(key, null) })
    }
  }
  return (
    <TableToolbar
      search={<SearchInput value={list.searchText} onChange={list.setSearchText} placeholder={placeholder} className="sm:w-full" />}
      inline={filters.length <= 1 && !extra}
      filters={
        filters.length > 0 || extra || dates ? (
          <>
            {filters.map((filter) => (
              <FilterSelect
                key={filter.key}
                label={filter.label}
                allLabel={filter.allLabel}
                value={list.values[filter.key] ?? null}
                options={filter.options}
                onChange={(value) => list.setFilter(filter.key, value)}
              />
            ))}
            {dates && (
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['date_from', 'From'],
                    ['date_to', 'To'],
                  ] as const
                ).map(([key, word]) => (
                  <label key={key} className="grid gap-1 text-meta font-semibold text-ink-muted">
                    {word}
                    <Input
                      type="date"
                      value={list.values[key] ?? ''}
                      onChange={(event) => list.setFilter(key, event.target.value || null)}
                      className="h-9 bg-card tabular-nums"
                    />
                  </label>
                ))}
              </div>
            )}
            {extra}
          </>
        ) : undefined
      }
      chips={chips}
      onClearFilters={list.clearFilters}
      actions={actions}
    />
  )
}
