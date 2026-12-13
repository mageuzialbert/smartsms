import { useCallback, useMemo } from 'react'
import type { SortingState } from '@tanstack/react-table'

import { useRowSelection } from '@/components/selection'
import { useDebouncedSearch, useUrlFilters } from '@/hooks/use-url-filters'
import { sortParamToState, sortStateToParam } from '@/lib/sorting'

/**
 * The state of a list page kept in the URL: page, search, sort and any extra
 * filters (`filterKeys`), plus the ticked rows of the page on screen.
 */
export function useListState({ defaultSort, filterKeys = ['status'] }: { defaultSort: string; filterKeys?: string[] }) {
  const filters = useUrlFilters()
  const search = filters.get('search') ?? ''
  const sort = filters.get('sort') ?? defaultSort
  const values = Object.fromEntries(filterKeys.map((key) => [key, filters.get(key)])) as Record<string, string | null>
  const params = { page: filters.page, search, sort, ...values }

  const commitSearch = useCallback((value: string) => filters.set({ search: value }), [filters])
  const [searchText, setSearchText] = useDebouncedSearch(search, commitSearch)

  const clearFilters = () => filters.set({ search: null, ...Object.fromEntries(filterKeys.map((key) => [key, null])) })
  const filtered = Boolean(search) || Object.values(values).some(Boolean)

  return {
    filters,
    params,
    search,
    values,
    searchText,
    setSearchText,
    filtered,
    clearFilters,
    setFilter: (key: string, value: string | null) => filters.set({ [key]: value }),
    table: {
      onPageChange: (page: number) => filters.set({ page }),
      sorting: sortParamToState(sort, defaultSort),
      onSortingChange: (next: SortingState) => filters.set({ sort: sortStateToParam(next) }),
    },
  }
}

/** Row ticks for the rows of a list (see useRowSelection). */
export function useListSelection<T>(params: object, rows: T[] | undefined, getId: (row: T) => string) {
  const ids = useMemo(() => (rows ?? []).map(getId), [rows, getId])
  return useRowSelection(JSON.stringify(params), ids)
}
