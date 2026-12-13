/** Shapes of /api/v1/admin (API\V1\Admin controllers) and the pure helpers the admin screens share. */

import type { AccountInformation } from '@/features/account/api'
import type { PermissionGroup } from '@/features/account/permissions'
import type { FieldOption } from '@/components/form/form-kit'

import { datesBetween, type RecentMessages } from '../dashboard/api.ts'

// ── Dashboard ───────────────────────────────────────────────────────────────

export interface AdminDashboardData {
  counts: Record<'servers' | 'plans' | 'customers' | 'subscriptions', { total: number; active: number }>
  /** All time, by the status customers see: in transit is Enroute or Accepted. */
  delivery: { delivered: number; in_transit: number; other: number }
  /** New customers in each of the last 12 months (`YYYY-MM`), oldest first. */
  growth: { month: string; customers: number }[]
  /** Paid invoices over the last 30 days (from `from`), the 30 days before, and per day. */
  revenue: { from: string; total: number; previous: number; daily: { date: string; amount: number }[] }
  /** The default currency's format, e.g. "TZS{PRICE}". */
  revenue_format: string
  /** The latest paid invoices. */
  payments: { uid: string; customer: string | null; amount: string; created_at: string | null }[]
  recent: RecentMessages
  /** The cron job has run at least once (storage/cronJobAvailable). */
  cron_ok: boolean
  sender_ids: { uid: string; sender_id: string; customer: { uid: string; name: string } | null; created_at: string | null }[]
  /** Offline payments waiting for approval, by what they pay for, and sender IDs waiting for review. */
  waiting: { payments: Record<WaitingPayment, number>; sender_ids: number }
  /** Over the last 30 days: the busiest customers, and active ones whose balance won't last 30 more days. */
  usage: { top: CustomerUsage[]; low: CustomerUsage[] }
}

export type WaitingPayment = 'top_up' | 'subscription' | 'sender_id' | 'number' | 'keyword'

export interface CustomerUsage {
  uid: string
  name: string
  /** Messages sent (outgoing and API) in the last 30 days. */
  messages: number
  /** Units those messages cost. */
  used: number
  /** Units left; -1 is unlimited, null unknown. */
  units: number | null
  /** Days the balance lasts at the last 30 days' pace. */
  days_left: number | null
}

/** An amount in the currency's format: formatPrice('TZS{PRICE}', 1200) → "TZS1,200". */
export function formatPrice(format: string, amount: number): string {
  const number = amount.toLocaleString('en-US', { maximumFractionDigits: 2 })
  return format.includes('{PRICE}') ? format.replace('{PRICE}', number) : `${format}${number}`
}

/** One point per day from `revenue.from` to `to`, 0 on days without a paid invoice. */
export function revenueSeries(revenue: AdminDashboardData['revenue'], to: string) {
  const totals = new Map(datesBetween(revenue.from, to).map((date) => [date, 0]))
  for (const row of revenue.daily) {
    if (totals.has(row.date)) totals.set(row.date, totals.get(row.date)! + row.amount)
  }
  return [...totals].map(([date, amount]) => ({ date, amount }))
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** New customers per month: "Jan" on the axis, "January 2026" in the tooltip. */
export function growthSeries(growth: AdminDashboardData['growth']) {
  return growth.map((row) => {
    const [year, month] = row.month.split('-').map(Number)
    const name = MONTHS[(month ?? 1) - 1] ?? row.month
    return { month: name.slice(0, 3), label: `${name} ${year}`, customers: row.customers }
  })
}

// ── Customers ───────────────────────────────────────────────────────────────

export interface CustomerRow {
  uid: string
  name: string
  email: string
  /** Path on the classic app (use classicUrl). */
  image_url: string | null
  status: boolean
  is_admin: boolean
  /** "-1" means unlimited. */
  sms_unit: string | null
  plan: string | null
  parent: { uid: string; name: string } | null
  created_at: string | null
  last_access_at: string | null
  /** False for admins (only the super admin edits those). */
  can_edit: boolean
  can_login_as: boolean
}

export interface CustomerDetail extends CustomerRow {
  first_name: string
  last_name: string | null
  locale: string | null
  timezone: string | null
  api_token_set: boolean
  information: AccountInformation
  permissions: string[]
  subscription: { uid: string; status: string; active: boolean; plan: string | null; ends_at: string | null } | null
  sending_servers: FieldOption[]
  dlt_entity_id: string | null
  dlt_telemarketer_id: string | null
  webhook_url: string | null
}

export interface CustomerOptions {
  languages: FieldOption[]
  permissions: PermissionGroup[]
  sending_servers: FieldOption[]
  dlt: boolean
}

export interface CustomerImportUpload {
  /** Token of the uploaded file, sent back to run the import. */
  file: string
  headers: string[]
  total: number
  fields: FieldOption[]
  required: string[]
}

const normalise = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '')

/** Columns whose header names a field ("First name", "first_name", "Email") start matched to it. */
export function suggestMapping(headers: readonly string[], fields: readonly FieldOption[]): Record<string, string | null> {
  const used = new Set<string>()
  return Object.fromEntries(
    headers.map((header) => {
      const key = normalise(header)
      const field = fields.find((item) => !used.has(item.value) && (normalise(item.value) === key || normalise(item.label) === key))
      if (field) used.add(field.value)
      return [header, field?.value ?? null]
    }),
  )
}

/** The required fields no column is matched to yet. */
export function missingFields(mapping: Record<string, string | null>, required: readonly string[]): string[] {
  const chosen = new Set(Object.values(mapping).filter(Boolean))
  return required.filter((field) => !chosen.has(field))
}

/** Up to two capital letters for an avatar: "Amina Said" → "AS". */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('')
}

/** "5,000", "Unlimited" or "—". */
export function unitsLabel(units: string | null, format: (value: number) => string): string {
  if (units === null || units === '') return '—'
  if (units === '-1') return 'Unlimited'
  return format(Number(units))
}

// ── Coverage (per customer here, per plan in A2) ────────────────────────────

export const PRICE_CHANNELS = [
  { key: 'plain_sms', receive: 'receive_plain_sms', label: 'SMS' },
  { key: 'voice_sms', receive: 'receive_voice_sms', label: 'Voice' },
  { key: 'mms_sms', receive: 'receive_mms_sms', label: 'MMS' },
  { key: 'whatsapp_sms', receive: 'receive_whatsapp_sms', label: 'WhatsApp' },
  { key: 'viber_sms', receive: 'receive_viber_sms', label: 'Viber' },
  { key: 'otp_sms', receive: 'receive_otp_sms', label: 'OTP' },
] as const

export type PriceKey = (typeof PRICE_CHANNELS)[number]['key'] | (typeof PRICE_CHANNELS)[number]['receive']

export interface CoverageRow {
  uid: string
  country: string | null
  iso_code: string | null
  country_code: string
  status: boolean
  prices: Record<PriceKey, string>
  /** Sending server column → server id ("" for the default). */
  servers: Record<string, string>
}

export interface CoverageOptions {
  countries: FieldOption[]
  servers: { key: string; label: string; options: FieldOption[] }[]
}

/** Prices shown in the list: the channels with a send or receive price above 0. */
export function pricedChannels(prices: Record<string, string>) {
  return PRICE_CHANNELS.filter((channel) => Number(prices[channel.key] || 0) > 0 || Number(prices[channel.receive] || 0) > 0)
}

// ── Subscriptions ───────────────────────────────────────────────────────────

export interface SubscriptionRow {
  uid: string
  status: 'active' | 'new' | 'pending' | 'ended' | 'renew' | string
  plan: { uid: string; name: string; price: string } | null
  customer: { uid: string; name: string; email: string } | null
  started_at: string | null
  ends_at: string | null
  created_at: string | null
}

export interface SubscriptionLogs extends SubscriptionRow {
  logs: { message: string; created_at: string | null }[]
  transactions: { uid: string; title: string; amount: string; status: string; created_at: string | null }[]
}

export const SUBSCRIPTION_STATUS: Record<string, { label: string; tone: 'success' | 'warning' | 'info' | 'neutral' | 'brand' }> = {
  active: { label: 'Active', tone: 'success' },
  pending: { label: 'Waiting for approval', tone: 'warning' },
  new: { label: 'New', tone: 'info' },
  renew: { label: 'Renewing', tone: 'brand' },
  ended: { label: 'Ended', tone: 'neutral' },
}

// ── Announcements ───────────────────────────────────────────────────────────

export interface AdminAnnouncementRow {
  uid: string
  title: string
  type: string | null
  recipients: number
  read: number
  created_at: string | null
}

export interface AdminAnnouncement extends AdminAnnouncementRow {
  description: string | null
}

export interface AnnouncementOptions {
  customers: (FieldOption & { has_phone: boolean })[]
  sending_servers: FieldOption[]
}

/** Read share as a whole percentage, or null when nobody received it. */
export function readShare(row: Pick<AdminAnnouncementRow, 'recipients' | 'read'>): number | null {
  return row.recipients > 0 ? Math.round((row.read / row.recipients) * 100) : null
}

// ── Plans (A2) ──────────────────────────────────────────────────────────────

export interface PlanRow {
  uid: string
  name: string
  price: string
  price_label: string
  /** "Month", "3 Months", "Non Expiry". */
  billing: string
  /** SMS units given with the plan; "-1" unlimited. */
  sms_units: string
  status: boolean
  is_popular: boolean
  show_in_customer: boolean
  /** Customers with an active subscription. */
  customers: number
  countries: number
  created_at: string | null
}

export const PLAN_LIMITS = ['sms_max', 'list_max', 'subscriber_max', 'subscriber_per_list_max', 'segment_per_list_max'] as const
export const PLAN_SWITCHES = [
  'list_import',
  'list_export',
  'api_access',
  'create_sub_account',
  'delete_sms_history',
  'add_previous_balance',
  'sender_id_verification',
  'send_spam_message',
] as const

export type PlanLimit = (typeof PLAN_LIMITS)[number]
export type PlanSwitch = (typeof PLAN_SWITCHES)[number]

export interface PlanDetail extends PlanRow {
  description: string | null
  currency_id: string
  billing_cycle: string
  frequency_amount: string
  frequency_unit: string
  tax_billing_required: boolean
  is_dlt: boolean
  features: Record<PlanLimit, string> & Record<PlanSwitch, boolean>
  speed: { sending_limit: string; sending_quota: string; sending_quota_time: string; sending_quota_time_unit: string; max_process: string }
  sender_id: {
    sender_id: string | null
    sender_id_price: string | null
    sender_id_billing_cycle: string | null
    sender_id_frequency_amount: string | null
    sender_id_frequency_unit: string | null
  }
  credit_prices: CreditTier[]
}

/** A top-up price tier: amounts from–to buy units at per_credit_cost each. */
export interface CreditTier {
  uid?: string
  unit_from: string
  unit_to: string
  per_credit_cost: string
}

export interface PlanOptions {
  currencies: (FieldOption & { format: string })[]
  sending_limits: FieldOption[]
}

export const BILLING_CYCLES = [
  { value: 'daily', label: 'Every day' },
  { value: 'monthly', label: 'Every month' },
  { value: 'yearly', label: 'Every year' },
  { value: 'non_expiry', label: 'Never expires' },
  { value: 'custom', label: 'Custom' },
]

export const FREQUENCY_UNITS = [
  { value: 'day', label: 'Days' },
  { value: 'week', label: 'Weeks' },
  { value: 'month', label: 'Months' },
  { value: 'year', label: 'Years' },
]

/**
 * Problems with top-up price tiers (amount ranges), in the order the rows
 * are shown: a row whose "to" is below its "from", or that overlaps another
 * once sorted (the server refuses both).
 */
export function tierProblems(tiers: readonly Pick<CreditTier, 'unit_from' | 'unit_to'>[]): string[] {
  const rows = tiers.map((tier, index) => ({ index, from: Number(tier.unit_from), to: Number(tier.unit_to) }))
  const problems: string[] = []
  for (const row of rows) {
    if (!Number.isInteger(row.from) || !Number.isInteger(row.to) || row.from < 0) problems.push(`Row ${row.index + 1}: enter whole amounts.`)
    else if (row.to < row.from) problems.push(`Row ${row.index + 1}: “to” is below “from”.`)
  }
  const sorted = [...rows].sort((a, b) => a.from - b.from)
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i]!.from <= sorted[i - 1]!.to) problems.push(`Rows ${sorted[i - 1]!.index + 1} and ${sorted[i]!.index + 1} overlap.`)
  }
  return problems
}

/**
 * Units a top-up of `amount` buys: the tier whose from–to range holds the
 * amount sets the price per unit (as CheckoutController::units rounds it).
 */
export function unitsForAmount(tiers: readonly CreditTier[], amount: number): { units: number; perUnit: number } | null {
  if (!(amount > 0)) return null
  const tier = tiers.find((item) => Number(item.unit_from) <= amount && amount <= Number(item.unit_to) && Number(item.per_credit_cost) > 0)
  if (!tier) return null
  const perUnit = Number(tier.per_credit_cost)
  return { units: Math.round(amount / perUnit), perUnit }
}

// ── Currencies and tax (A2) ─────────────────────────────────────────────────

export interface CurrencyRow {
  uid: string
  name: string
  code: string
  format: string
  /** 1234.5 in this format. */
  example: string
  status: boolean
  plans: number
  created_at: string | null
}

export interface TaxSettings {
  enabled: boolean
  default_rate: string
  countries: { code: string; name: string; rate: string }[]
  options: FieldOption[]
}
