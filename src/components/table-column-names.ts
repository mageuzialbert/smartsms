import type { Column } from '@tanstack/react-table'

/** Columns that are controls (row checkbox, row menu), not data: never in the Columns menu or labelled on a card. */
const CONTROL_COLUMNS = new Set(['select', 'actions'])

/** The column's name (meta.label, else a plain-text header), or null when it has none; e.g. for the phone cards' labels. */
export function columnName<TData>(column: Column<TData, unknown>): string | null {
  const { meta, header } = column.columnDef
  if (meta?.label) return meta.label
  return typeof header === 'string' && header.trim() !== '' ? header : null
}

export function isControlColumn(id: string): boolean {
  return CONTROL_COLUMNS.has(id)
}
