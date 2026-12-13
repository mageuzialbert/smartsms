import type { FieldOption } from '@/components/form/form-kit'
import type { PermissionGroup } from '@/features/account/permissions'

// ── System settings (GET /admin/settings) ─────────────────────────────────────

export interface GeneralSettings {
  app_name: string
  app_title: string
  app_keyword: string
  company_address: string
  footer_text: string
  country: string
  timezone: string
  date_format: string
  time_format: string
  language: string
  custom_script: string
  logo_url: string | null
  favicon_url: string | null
  options: { countries: string[]; languages: FieldOption[]; date_formats: FieldOption[]; time_formats: FieldOption[] }
}

export interface EmailSettings {
  driver: 'smtp' | 'sendmail'
  host: string
  port: string
  encryption: string
  username: string
  has_password: boolean
  from_email: string
  from_name: string
}

export const SOCIAL_PROVIDERS = [
  { key: 'facebook', label: 'Facebook' },
  { key: 'twitter', label: 'Twitter / X' },
  { key: 'google', label: 'Google' },
  { key: 'github', label: 'GitHub' },
] as const
export type SocialProvider = (typeof SOCIAL_PROVIDERS)[number]['key']

export type AuthenticationSettings = {
  client_registration: boolean
  registration_verification: boolean
  client_can_delete_account: boolean
  client_can_create_subaccount: boolean
  client_can_delete_subaccount: boolean
  captcha_in_login: boolean
  captcha_in_client_registration: boolean
  two_factor: boolean
  two_factor_send_by: string
  captcha_site_key: string
  has_captcha_secret_key: boolean
} & { [K in `login_with_${SocialProvider}`]: boolean } & { [K in `${SocialProvider}_client_id`]: string } & {
  [K in `has_${SocialProvider}_client_secret`]: boolean
}

export interface NotificationSettings {
  flags: Record<string, boolean>
  gateway: string
  sender_id: string
  phone: string
  from_name: string
  email: string
  gateways: FieldOption[]
}

export interface PusherSettings {
  broadcast_driver: 'log' | 'pusher'
  app_id: string
  app_key: string
  app_cluster: string
  has_secret: boolean
}

export interface SystemSettings {
  general?: GeneralSettings
  email?: EmailSettings
  authentication?: AuthenticationSettings
  permissions?: { groups: PermissionGroup[]; selected: string[] }
  notifications?: NotificationSettings
  pusher?: PusherSettings
  dlt?: { trai_dlt: boolean; gateway_wise_billing: boolean }
  background_jobs?: { php_path: string; command: string }
  license?: { license_type: string; license: string }
}

/** The notification switches, in the order the settings page lists them. */
export const NOTIFICATION_EVENTS: { label: string; email: string; sms?: string }[] = [
  { label: 'New customer signs up', email: 'user_registration_notification_email', sms: 'user_registration_notification_sms' },
  { label: 'Sender ID requested', email: 'sender_id_notification_email', sms: 'sender_id_notification_sms' },
  { label: 'New subscription', email: 'subscription_notification_email', sms: 'subscription_notification_sms' },
  { label: 'Keyword bought', email: 'keyword_notification_email', sms: 'keyword_notification_sms' },
  { label: 'Phone number bought', email: 'phone_number_notification_email', sms: 'phone_number_notification_sms' },
  { label: 'Message blocked by spam filter', email: 'block_message_notification_email', sms: 'block_message_notification_sms' },
  { label: 'Administrator signs in', email: 'login_notification_email' },
]

/** Placeholder for a credential field: the server never sends stored secrets back. */
export function secretPlaceholder(isSet: boolean): string {
  return isSet ? 'Saved. Leave blank to keep it' : 'Not set'
}

// ── Lists ─────────────────────────────────────────────────────────────────────

export interface CountryRow {
  uid: string
  name: string
  iso_code: string
  country_code: string
  status: boolean
}

export interface CountryOption {
  name: string
  iso_code: string
  country_code: string
}

export interface LanguageRow {
  code: string
  name: string
  iso_code: string
  status: boolean
  users: number
  is_default: boolean
  has_files: boolean
  /** Why it cannot be turned off or deleted. */
  locked: string | null
}

export interface TranslationEntry {
  key: string
  value: string
  english: string
}

export interface PaymentGatewayRow {
  uid: string
  name: string
  type: string
  status: boolean
  is_default: boolean
  configured: boolean
}

export interface GatewayField {
  key: string
  label: string
  kind: 'text' | 'secret' | 'select' | 'textarea' | 'email' | 'url'
  required: boolean
  /** Null for credentials, which are never sent back. */
  value: string | null
  is_set: boolean
  options: FieldOption[] | null
}

export interface PaymentGatewayDetail extends Omit<PaymentGatewayRow, 'configured'> {
  fields: GatewayField[]
}

export interface EmailTemplateRow {
  uid: string
  name: string
  slug: string
  subject: string
  status: boolean
  updated_at: string | null
}

export interface EmailTemplateDetail extends Omit<EmailTemplateRow, 'updated_at'> {
  content: string
  tags: string[]
}

export interface PluginRow {
  uid: string
  name: string
  title: string
  description: string
  version: string
  active: boolean
  installed: string | null
}

// ── Translation editor helpers ───────────────────────────────────────────────

/** Entries matching the search (key, translation or English) and, optionally, only those still untranslated. */
export function filterEntries(entries: readonly TranslationEntry[], edits: Readonly<Record<string, string>>, search: string, onlyMissing: boolean) {
  const needle = search.trim().toLowerCase()
  return entries.filter((entry) => {
    const value = edits[entry.key] ?? entry.value
    if (onlyMissing && value.trim() !== '' && value !== entry.english) return false
    if (!needle) return true
    return entry.key.toLowerCase().includes(needle) || value.toLowerCase().includes(needle) || entry.english.toLowerCase().includes(needle)
  })
}

/** The edits that differ from what is saved. */
export function changedStrings(entries: readonly TranslationEntry[], edits: Readonly<Record<string, string>>): Record<string, string> {
  const saved = new Map(entries.map((entry) => [entry.key, entry.value]))
  return Object.fromEntries(Object.entries(edits).filter(([key, value]) => saved.has(key) && saved.get(key) !== value))
}

/**
 * Reads an exported translation file ({ "group.key": "text" }) and keeps the known keys whose
 * text is a string. Returns the strings and how many entries were ignored.
 */
export function parseTranslationFile(text: string, known: ReadonlySet<string>): { strings: Record<string, string>; ignored: number } {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('This file is not valid JSON. Use a file exported from this page.')
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('The file must hold an object of "key": "text" pairs.')
  const strings: Record<string, string> = {}
  let ignored = 0
  for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
    if (known.has(key) && typeof value === 'string') strings[key] = value
    else ignored++
  }
  return { strings, ignored }
}

/** Gateway credentials to send: blank secrets are left out so the stored ones are kept. */
export function gatewayOptions(fields: readonly GatewayField[], values: Readonly<Record<string, string>>): Record<string, string> {
  return Object.fromEntries(
    fields.filter((field) => !(field.kind === 'secret' && (values[field.key] ?? '').trim() === '')).map((field) => [field.key, values[field.key] ?? '']),
  )
}
