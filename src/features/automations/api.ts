import type { StatusTone } from '@/components/status-pill'
import type { Channel, ComposerOptions } from '@/features/compose/api'

export interface AutomationRow {
  uid: string
  name: string
  sms_type: string
  status: 'active' | 'inactive' | 'error'
  group: string | null
  contacts: number
  created_at: string | null
  updated_at: string | null
}

export interface AutomationDetail extends AutomationRow {
  message: string | null
  timezone: string | null
  before: string | null
  at: string | null
  senders: string[]
  delivered: number
  failed: number
  pending: number
  reason: string | null
}

export interface AutomationContact {
  uid: string
  phone: string
  status: string | null
  triggered_at: string | null
}

type AutomationChannel = Extract<Channel, 'sms' | 'voice' | 'mms' | 'whatsapp' | 'viber'>

export interface AutomationOptions extends Pick<ComposerOptions, 'has_subscription' | 'timezone' | 'sender' | 'templates' | 'tags' | 'sending_servers' | 'voice_languages' | 'languages'> {
  channels: AutomationChannel[]
  needs_dlt: boolean
  channel_numbers: Partial<Record<AutomationChannel, string[]>>
  before: { value: string; label: string }[]
  groups: { id: string; name: string; fields: { uid: string; label: string; tag: string; type: string }[] }[]
}

export const AUTOMATION_STATUS: Record<string, { tone: StatusTone; label: string }> = {
  active: { tone: 'success', label: 'Running' },
  inactive: { tone: 'neutral', label: 'Paused' },
  error: { tone: 'danger', label: 'Error' },
}

/** The custom field most likely to hold a birthday: a date field, else one named like it. */
export function guessBirthdayField(fields: AutomationOptions['groups'][number]['fields']): string {
  const named = (field: { label: string; tag: string }) => /birth|dob/i.test(`${field.label} ${field.tag}`)
  return (fields.find((field) => field.type === 'date' && named(field)) ?? fields.find((field) => field.type === 'date') ?? fields.find(named))?.uid ?? ''
}
