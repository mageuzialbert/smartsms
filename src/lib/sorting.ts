import type { SortingState } from '@tanstack/react-table'

/** API sort param ("-stock") → table sorting state ([{ id: 'stock', desc: true }]). */
export function sortParamToState(sort: string | null, fallback: string): SortingState {
  const value = sort || fallback
  return [{ id: value.replace(/^-/, ''), desc: value.startsWith('-') }]
}

/** Table sorting state → API sort param. */
export function sortStateToParam(sorting: SortingState): string | null {
  const first = sorting[0]
  return first ? `${first.desc ? '-' : ''}${first.id}` : null
}
