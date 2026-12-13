import type { StatusCounts } from '../reports/api'

export interface DashboardData {
  messages: StatusCounts
  campaigns: { total: number; running: number }
  templates: number
  groups: number
  contacts: number
  /** Contacts added in the last 30 days. */
  contacts_new: number
  blacklist: number
  /** `unpaid` leaves out offline payments the customer has made, which wait for an admin (`awaiting`). */
  invoices: { total: number; unpaid: number; awaiting: number }
  plan: { name: string; price: string; ends_at: string | null; subscription_uid: string } | null
  parent: { uid: string; name: string } | null
  announcements: { uid: string; title: string; created_at: string | null }[]
  recent: RecentMessages
}

export type Direction = 'outgoing' | 'incoming' | 'api'

/** Messages of the last 30 days (`from`–`to`, dates), and the 30 days before as totals. */
export interface RecentMessages {
  from: string
  to: string
  daily: { date: string; type: string; direction: Direction; count: number }[]
  previous: { type: string; direction: Direction; count: number }[]
}

export const DIRECTIONS = [
  { value: 'all', label: 'All' },
  { value: 'outgoing', label: 'Sent' },
  { value: 'incoming', label: 'Received' },
  { value: 'api', label: 'API' },
] as const

export type DirectionFilter = (typeof DIRECTIONS)[number]['value']

const DAY = 86_400_000

/** Every date from `from` to `to`, both included: "2026-11-13", "2026-11-14" … (UTC, so no day is skipped or repeated). */
export function datesBetween(from: string, to: string): string[] {
  const dates: string[] = []
  const end = Date.parse(`${to}T00:00:00Z`)
  for (let time = Date.parse(`${from}T00:00:00Z`); time <= end && dates.length < 400; time += DAY) {
    dates.push(new Date(time).toISOString().slice(0, 10))
  }
  return dates
}

/** "13 Nov" from "2026-11-13". */
export function shortDate(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
}

function matches(row: { type: string; direction: Direction }, type: string, direction: DirectionFilter): boolean {
  return (type === 'all' || row.type === type) && (direction === 'all' || row.direction === direction)
}

/** One bar per day of the period: the messages matching the type and direction. */
export function dailySeries(recent: RecentMessages, type: string, direction: DirectionFilter) {
  const totals = new Map(datesBetween(recent.from, recent.to).map((date) => [date, 0]))
  for (const row of recent.daily) {
    if (matches(row, type, direction) && totals.has(row.date)) totals.set(row.date, totals.get(row.date)! + row.count)
  }
  return [...totals].map(([date, messages]) => ({ date, label: shortDate(date), messages }))
}

/** The period's messages and the 30 days before's, for the same type and direction. */
export function periodTotals(recent: RecentMessages, type: string, direction: DirectionFilter): { current: number; previous: number } {
  const sum = (rows: { type: string; direction: Direction; count: number }[]) =>
    rows.reduce((total, row) => (matches(row, type, direction) ? total + row.count : total), 0)
  return { current: sum(recent.daily), previous: sum(recent.previous) }
}

export type Trend = 'up' | 'down' | 'flat'

/** "up 12% on the 30 days before"; null when there is nothing to compare with. */
export function describeChange(current: number, previous: number): { label: string; trend: Trend } | null {
  if (previous <= 0) return null
  const percent = Math.round(((current - previous) / previous) * 100)
  if (percent === 0) return { label: 'the same as the 30 days before', trend: 'flat' }
  return { label: `${percent > 0 ? 'up' : 'down'} ${Math.abs(percent).toLocaleString('en')}% on the 30 days before`, trend: percent > 0 ? 'up' : 'down' }
}
