/** Types for Sending setup: /api/v1/sender-ids, /numbers, /keywords, /templates. */

export interface Billing {
  price: number
  /** Formatted with the currency, or "Free". */
  price_label: string
  /** "Every Month", "Year"… */
  period: string
  billing_cycle: string | null
}

export type SenderIdStatus = 'active' | 'pending' | 'payment_required' | 'expired' | 'block'

export interface SenderIdRow extends Billing {
  uid: string
  sender_id: string
  status: SenderIdStatus
  description: string | null
  can_pay: boolean
  validity_date: string | null
  created_at: string | null
}

export interface SenderIdPlans {
  plans: ({ id: number } & Billing)[]
  needs_dlt: boolean
  has_subscription: boolean
}

export interface NumberRow extends Billing {
  uid: string
  number: string
  status: 'assigned' | 'available' | 'expired'
  capabilities: string[]
  can_pay: boolean
  validity_date: string | null
  created_at: string | null
}

export interface ForSaleNumber extends Billing {
  uid: string
  number: string
  capabilities: string[]
}

export interface KeywordRow extends Billing {
  uid: string
  title: string
  keyword_name: string
  sender_id: string | null
  reply_text: string | null
  reply_voice: string | null
  reply_mms: string | null
  status: 'assigned' | 'available' | 'expired'
  can_pay: boolean
  validity_date: string | null
  created_at: string | null
}

export interface ForSaleKeyword extends Billing {
  uid: string
  title: string
  keyword_name: string
}

export interface SenderChoices {
  verification: boolean
  sender_ids: string[]
  phone_numbers: string[]
}

export interface TemplateRow {
  uid: string
  name: string
  message: string
  status: boolean
  approved: 'approved' | 'in_review' | 'block'
  dlt_template_id: string | null
  dlt_category: string | null
  sender_id: string | null
  created_at: string | null
  updated_at: string | null
}

export interface TemplateOptions {
  needs_dlt: boolean
  sender_ids: { id: string; sender_id: string }[]
  tags: string[]
}

export const CAPABILITY_LABELS: Record<string, string> = {
  sms: 'SMS',
  voice: 'Voice',
  mms: 'MMS',
  whatsapp: 'WhatsApp',
  viber: 'Viber',
  otp: 'OTP',
}
