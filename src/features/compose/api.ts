import type { FieldOption } from '@/components/form/form-kit'
import type { SenderChoices } from '@/features/sending/api'

/** Types and channel facts for the message composer (/api/v1/compose/{channel}). */

export type Channel = 'sms' | 'voice' | 'mms' | 'whatsapp' | 'viber' | 'otp'
export type Mode = 'quick' | 'campaign' | 'file'

export interface ComposerOptions {
  channel: Channel
  modes: Mode[]
  has_subscription: boolean
  needs_dlt: boolean
  /** SMS units left; null when unlimited. */
  balance: number | null
  timezone: string
  sender: SenderChoices
  countries: { id: string; label: string; code: string }[]
  templates: { id: string; name: string; message: string; dlt_template_id: string | null }[]
  groups: { id: string; name: string; subscribers: number; tags: string[] }[]
  tags: string[]
  sending_servers: { id: string; name: string }[]
  voice_languages: FieldOption[]
  languages: FieldOption[]
}

export interface UploadedList {
  id: string
  header: boolean
  columns: number
  preview: string[][]
  total: number
}

export interface QuickSendResult {
  message: string
  sent: number
  errors: string[]
}

interface ChannelInfo {
  label: string
  /** SMS-style text: show the parts counter. */
  counter: boolean
  /** A picture or video: required, optional, or none (voice has its own recording). */
  media: 'required' | 'optional' | null
}

export const CHANNELS: Record<Channel, ChannelInfo> = {
  sms: { label: 'SMS', counter: true, media: null },
  voice: { label: 'Voice', counter: false, media: null },
  mms: { label: 'MMS', counter: false, media: 'required' },
  whatsapp: { label: 'WhatsApp', counter: false, media: 'optional' },
  viber: { label: 'Viber', counter: false, media: 'optional' },
  otp: { label: 'OTP', counter: true, media: null },
}

/** Mode → address segment and title (paths mirror the Blade ones). */
export const MODES: Record<Mode, { path: string; title: string }> = {
  quick: { path: 'quick-send', title: 'Quick send' },
  campaign: { path: 'campaign-builder', title: 'Campaign builder' },
  file: { path: 'import', title: 'Send using file' },
}

export const FREQUENCIES: FieldOption[] = [
  { value: 'onetime', label: 'Once' },
  { value: 'daily', label: 'Every day' },
  { value: 'monthly', label: 'Every month' },
  { value: 'yearly', label: 'Every year' },
  { value: 'custom', label: 'Custom' },
]

export const UNITS: FieldOption[] = [
  { value: 'day', label: 'Days' },
  { value: 'week', label: 'Weeks' },
  { value: 'month', label: 'Months' },
  { value: 'year', label: 'Years' },
]

/** The column that most looks like phone numbers: mostly digits, at least 9 of them. */
export function guessPhoneColumn(rows: string[][], header: boolean): number {
  const sample = header ? rows.slice(1) : rows
  const width = Math.max(0, ...rows.map((row) => row.length))
  for (let column = 0; column < width; column++) {
    const named = header && /phone|mobile|number|msisdn|simu/i.test(rows[0]?.[column] ?? '')
    const digits = sample.some((row) => (row[column] ?? '').replace(/\D/g, '').length >= 9)
    if (named || digits) return column
  }
  return 0
}

export type MessagePiece = { text: string } | { tag: string }

/** "Hi {FIRST_NAME}!" → text "Hi ", tag FIRST_NAME, text "!" (for the preview). */
export function splitTags(message: string): MessagePiece[] {
  const pieces: MessagePiece[] = []
  let last = 0
  for (const match of message.matchAll(/\{([A-Za-z0-9_]+)\}/g)) {
    if (match.index > last) pieces.push({ text: message.slice(last, match.index) })
    pieces.push({ tag: match[1]! })
    last = match.index + match[0].length
  }
  if (last < message.length) pieces.push({ text: message.slice(last) })
  return pieces
}
