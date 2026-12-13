/** Shapes of the admin sending endpoints (API\V1\Admin\SendingServer…, SenderId, Number, Keyword, Template, TemplateTag) and their pure helpers. */

import type { FieldOption } from '@/components/form/form-kit'
import type { Billing, SenderIdStatus } from '@/features/sending/api'

// ── Sending servers ─────────────────────────────────────────────────────────

export const SERVER_FEATURES = ['plain', 'schedule', 'voice', 'mms', 'two_way', 'whatsapp', 'viber', 'otp'] as const
export type ServerFeature = (typeof SERVER_FEATURES)[number]

export const FEATURE_LABELS: Record<ServerFeature, string> = {
  plain: 'SMS',
  schedule: 'Scheduling',
  voice: 'Voice',
  mms: 'MMS',
  two_way: 'Two-way',
  whatsapp: 'WhatsApp',
  viber: 'Viber',
  otp: 'OTP',
}

export interface Quota {
  value: number
  base: number
  unit: string
}

export interface SendingServerRow {
  uid: string
  name: string
  /** Gateway key, e.g. "Twilio". */
  settings: string
  type: 'http' | 'smpp' | 'whatsapp' | string
  custom: boolean
  status: boolean
  features: ServerFeature[]
  quota: Quota
  is_whatsender: boolean
  /** Plan and customer coverage rows (and customer assignments) that send through it; it cannot be deleted while > 0. */
  in_use: number
  created_at: string | null
}

export interface GatewayOption {
  key: string
  name: string
  type: string
  features: ServerFeature[]
}

export interface GatewayField {
  name: string
  label: string
  input: 'text' | 'number' | 'password' | 'url' | 'email' | 'select' | 'textarea'
  required: boolean
  placeholder?: string
  options?: { value: string; label: string }[]
  /** Shown only while another field has this value (Zender's mode). */
  show_when?: { field: string; value: string }
  help?: string
  /** Masked until revealed: passwords, tokens, keys. */
  secret: boolean
  value: string
}

export interface GatewayForm {
  key: string
  name: string
  type: string
  /** Setup notes from the classic page; trusted HTML (links and <code>). */
  notes: string[]
  /** The callback URLs in the notes end with the server's ID once it is saved. */
  notes_pending_uid: boolean
  dlt_notice: boolean
  fields: GatewayField[]
  /** Features this gateway lets the admin switch. */
  features: ServerFeature[]
  values: { name: string; quota_value: number; quota_base: number; quota_unit: string; features: Record<ServerFeature, boolean> }
  /** New servers ask for per-country unit costs when gateway-wise billing is on. */
  gateway_wise_billing: boolean
  /** Countries a new server can be priced for (gateway-wise billing only). */
  countries: FieldOption[]
}

export interface ServerUsage {
  plans: number
  customers: number
  total: number
}

export type SendingServerDetail = SendingServerRow & { usage: ServerUsage } & (
    | { custom: false; form: GatewayForm | null; billing_enabled: boolean }
    | { custom: true; values: CustomServerValues }
  )

export interface CustomServerValues {
  name: string
  api_link: string
  success_keyword: string
  quota_value: number | string
  quota_base: number | string
  quota_unit: string
  plain: boolean
  schedule: boolean
  [column: string]: string | number | boolean
}

/** "500 per minute", "60 per 2 hours". */
export function quotaLabel(quota: Quota): string {
  const unit = quota.base === 1 ? quota.unit : `${quota.base} ${quota.unit}s`
  return `${quota.value.toLocaleString('en-US')} per ${unit}`
}

/** The gateway's fields that apply to the current values (hides the other Zender mode's fields). */
export function visibleFields(fields: GatewayField[], values: Record<string, unknown>): GatewayField[] {
  return fields.filter((field) => !field.show_when || String(values[field.show_when.field] ?? '') === field.show_when.value)
}

export type GatewayKind = 'all' | 'sms' | 'whatsapp' | 'smpp'

/** Gateways matching the search (name or key) and kind, best matches (name starts with the search) first. */
export function filterGateways(gateways: GatewayOption[], search: string, kind: GatewayKind): GatewayOption[] {
  const needle = search.trim().toLowerCase()
  const matches = gateways.filter((gateway) => {
    if (kind === 'whatsapp' && gateway.type !== 'whatsapp' && !gateway.features.includes('whatsapp')) return false
    if (kind === 'smpp' && gateway.type !== 'smpp') return false
    if (kind === 'sms' && !gateway.features.includes('plain')) return false
    return !needle || gateway.name.toLowerCase().includes(needle) || gateway.key.toLowerCase().includes(needle)
  })
  if (!needle) return matches
  const starts = (gateway: GatewayOption) => (gateway.name.toLowerCase().startsWith(needle) ? 0 : 1)
  return [...matches].sort((a, b) => starts(a) - starts(b))
}

export const QUOTA_UNITS: FieldOption[] = [
  { value: 'minute', label: 'Minute' },
  { value: 'hour', label: 'Hour' },
  { value: 'day', label: 'Day' },
]

/** Custom HTTP gateway: optional parameters, each with a value and whether it is sent. */
export const CUSTOM_PARAMS = [
  { key: 'password', label: 'Password' },
  { key: 'action', label: 'Action' },
  { key: 'source', label: 'Sender (source)' },
  { key: 'unicode', label: 'Unicode' },
  { key: 'route', label: 'Route' },
  { key: 'language', label: 'Language' },
  { key: 'custom_one', label: 'Custom 1' },
  { key: 'custom_two', label: 'Custom 2' },
  { key: 'custom_three', label: 'Custom 3' },
] as const

// ── Gateway-wise billing ────────────────────────────────────────────────────

export const BILLING_CHANNELS = [
  { key: 'plain', label: 'SMS' },
  { key: 'voice', label: 'Voice' },
  { key: 'mms', label: 'MMS' },
  { key: 'whatsapp', label: 'WhatsApp' },
  { key: 'viber', label: 'Viber' },
  { key: 'otp', label: 'OTP' },
] as const

/** plain_sms, receive_plain_sms, voice_sms… in the API's order. */
export const BILLING_KEYS = BILLING_CHANNELS.flatMap((channel) => [`${channel.key}_sms`, `receive_${channel.key}_sms`])

export interface BillingRow {
  uid: string
  country: string
  iso_code: string
  country_code: string
  status: boolean
  options: Record<string, number>
}

/** Unit costs typed in the form → numbers for the API (blank = 0). */
export function billingInput(values: Record<string, string>): Record<string, number> {
  const out: Record<string, number> = {}
  for (const key of BILLING_KEYS) {
    const value = Number(String(values[key] ?? '').replace(/,/g, ''))
    out[key] = Number.isFinite(value) && value > 0 ? value : 0
  }
  return out
}

// ── WhatSender ──────────────────────────────────────────────────────────────

export interface WhatsenderDevice {
  id: string | null
  alias: string | null
  phone: string | null
  wid: string | null
  status: string | null
  session: string | null
  app_version: string | null
  plan: string | null
  battery: number | null
  is_business: boolean
  wa_version: string | null
  platform: string | null
  os_version: string | null
}

// ── Sender IDs, numbers, keywords ───────────────────────────────────────────

export interface Owner {
  uid: string
  name: string
  email: string
}

export interface SendingOptions {
  customers: (FieldOption & { uid: string })[]
  currencies: (FieldOption & { format: string })[]
  billing_cycles: FieldOption[]
  sender_ids: (FieldOption & { user_id: string })[]
  template_tags: FieldOption[]
  dlt: boolean
}

export interface PriceValues {
  price: number | string
  currency_id: string
  billing_cycle: string
  frequency_amount: number | string | null
  frequency_unit: string | null
}

export interface AdminSenderIdRow extends Billing {
  uid: string
  sender_id: string
  status: SenderIdStatus
  customer: Owner | null
  description: string | null
  entity_id: string | null
  document: string | null
  validity_date: string | null
  currency: string | null
  created_at: string | null
}

export interface SenderIdPlanRow extends Billing {
  uid: string
  currency: string | null
  created_at: string | null
}

export interface AdminNumberRow extends Billing {
  uid: string
  number: string
  status: 'available' | 'assigned' | 'expired' | string
  customer: Owner | null
  capabilities: string[]
  validity_date: string | null
  currency: string | null
  created_at: string | null
}

export interface AdminKeywordRow extends Billing {
  uid: string
  title: string
  keyword_name: string
  sender_id: string | null
  reply_text: string | null
  reply_voice: string | null
  reply_mms: string | null
  status: 'available' | 'assigned' | 'expired' | string
  customer: Owner | null
  validity_date: string | null
  currency: string | null
  created_at: string | null
}

/** Numbers and keywords from the admin's side: for sale, or a customer's. */
export const STOCK_STATUS: Record<string, { tone: 'success' | 'info' | 'danger' | 'neutral'; label: string }> = {
  available: { tone: 'info', label: 'For sale' },
  assigned: { tone: 'success', label: 'Assigned' },
  expired: { tone: 'danger', label: 'Expired' },
}

/** List filter for stock (numbers and keywords). */
export const STOCK_FILTER = {
  key: 'status',
  label: 'Status',
  allLabel: 'Any status',
  options: [
    { value: 'available', label: 'For sale' },
    { value: 'assigned', label: 'Assigned' },
    { value: 'expired', label: 'Expired' },
  ],
}

/** The form's price fields → the API's (custom frequency only for custom cycles). */
export function priceInput(values: { price: string; currency_id: string; billing_cycle: string; frequency_amount: string; frequency_unit: string }) {
  const custom = values.billing_cycle === 'custom'
  return {
    price: values.price.replace(/,/g, '').trim(),
    currency_id: values.currency_id,
    billing_cycle: values.billing_cycle,
    frequency_amount: custom ? values.frequency_amount : null,
    frequency_unit: custom ? values.frequency_unit : null,
  }
}

/** Saved price values → the form's strings. */
export function priceDefaults(values: PriceValues | undefined, options: SendingOptions) {
  return {
    price: values ? String(values.price) : '0',
    currency_id: values?.currency_id || options.currencies[0]?.value || '',
    billing_cycle: values?.billing_cycle || 'monthly',
    frequency_amount: values?.frequency_amount != null ? String(values.frequency_amount) : '1',
    frequency_unit: values?.frequency_unit || 'month',
  }
}

// ── Templates and tags ──────────────────────────────────────────────────────

export interface AdminTemplateRow {
  uid: string
  name: string
  message: string
  status: boolean
  approved: 'approved' | 'in_review' | 'block' | string
  customer: Owner | null
  dlt_template_id: string | null
  dlt_category: string | null
  sender_id: string | null
  created_at: string | null
}

export const DLT_CATEGORIES: FieldOption[] = [
  { value: 'promotional', label: 'Promotional' },
  { value: 'transactional', label: 'Transactional' },
  { value: 'service_explicit', label: 'Service (explicit)' },
  { value: 'service_implicit', label: 'Service (implicit)' },
]

export interface TemplateTagRow {
  uid: string
  name: string
  tag: string
  type: string
  required: boolean
  created_at: string | null
}

export const TAG_TYPES: FieldOption[] = ['text', 'email', 'number', 'tel', 'url', 'date'].map((value) => ({ value, label: value }))

/** The placeholder a tag name becomes, as the API builds it: "Policy number" → policy_number. */
export function tagFor(name: string): string {
  return name.trim().toLowerCase().replace(/[ -]/g, '_')
}

/** Tags every contact has; a new tag cannot reuse them. */
export const BUILT_IN_TAGS = ['email', 'username', 'company', 'first_name', 'last_name', 'birth_date', 'anniversary_date', 'address']
