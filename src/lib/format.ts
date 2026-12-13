/** Display formats shared by the screens. Dates come from the API as ISO 8601. */

const NUMBER = new Intl.NumberFormat('en')
const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const DATE_TIME = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const TIME = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })

export function formatNumber(value: number | null | undefined): string {
  return value === null || value === undefined ? '—' : NUMBER.format(value)
}

/** "12 Dec 2026" */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '—' : DATE.format(date)
}

/**
 * The app stores a plan that never ends as an end date centuries away
 * (e.g. 3025); anything from 2100 on means "no end date".
 */
export function isOpenEnded(iso: string | null | undefined): boolean {
  if (!iso) return false
  const date = new Date(iso)
  return !Number.isNaN(date.getTime()) && date.getUTCFullYear() >= 2100
}

/** An end date, or "No end date" for a plan that never ends. */
export function formatEndDate(iso: string | null | undefined): string {
  return isOpenEnded(iso) ? 'No end date' : formatDate(iso)
}

/** "12 Dec 2026, 16:49" */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '—' : DATE_TIME.format(date)
}

/** "16:49" */
export function formatTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '—' : TIME.format(date)
}

/** "1 contact", "3 contacts" (with the number formatted). */
export function plural(count: number, one: string, many = `${one}s`): string {
  return `${NUMBER.format(count)} ${count === 1 ? one : many}`
}
