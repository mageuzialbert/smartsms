import type { FieldOption } from '@/components/form/form-kit'
import type { StatusTone } from '@/components/status-pill'

/** Types for /api/v1/reports and /api/v1/campaigns. */

export interface ReportRow extends AdminReportFields {
  uid: string
  created_at: string | null
  direction: 'outgoing' | 'incoming' | 'api'
  sms_type: string
  from: string | null
  to: string | null
  sms_count: number
  cost: number
  status: string | null
  /** The gateway can be asked for the delivery status. */
  can_check: boolean
}

/** Admin rows (/admin/reports) also say whose message it is, which server sent it and the gateway's own status. */
export interface AdminReportFields {
  customer?: { uid: string; name: string; email: string } | null
  server?: { uid: string; name: string } | null
  gateway_status?: string | null
}

/** Where a message list reads from and links to: the customer's own history or (admin) everyone's. */
export interface ReportScope {
  /** API path: /reports or /admin/reports. */
  api: string
  campaignLink: (uid: string) => string
  /** Admin lists add customer and server columns and filters. */
  admin?: { customers: FieldOption[]; servers: FieldOption[] }
}

export const CUSTOMER_REPORTS: ReportScope = { api: '/reports', campaignLink: (uid) => `/reports/campaigns/${uid}/overview` }

export interface ReportDetail extends ReportRow, AdminReportFields {
  message: string | null
  media_url: string | null
  /** uid of the campaign it belongs to. */
  campaign: string | null
}

export type StatusCounts = Record<'delivered' | 'enroute' | 'accepted' | 'expired' | 'undelivered' | 'rejected' | 'skipped' | 'failed' | 'total', number>

export interface CampaignRow {
  uid: string
  name: string
  sms_type: string
  channel: 'sms' | 'voice' | 'mms' | 'whatsapp' | 'viber' | 'otp' | null
  schedule_type: 'onetime' | 'recurring' | null
  status: string
  upload_type: string | null
  recipients: number
  delivered: number
  failed: number
  run_at: string | null
  created_at: string | null
  can_pause: boolean
  can_restart: boolean
  can_resend: boolean
  can_edit: boolean
}

export interface CampaignDetail extends CampaignRow {
  message: string | null
  media_url: string | null
  language: string | null
  gender: string | null
  timezone: string | null
  schedule_time: string | null
  recurring_end: string | null
  frequency_cycle: string | null
  frequency_amount: number | null
  frequency_unit: string | null
  sending_server: string | null
  dlt_template_id: string | null
  reason: string | null
  originator: 'sender_id' | 'phone_number'
  senders: string[]
  groups: string[]
  group_names: string[]
  counts: StatusCounts
}

export interface Analysis {
  from: string
  to: string
  totals: { type: string; messages: number; parts: number; cost: number; delivered: number }[]
  daily: ({ date: string } & Record<string, number | string>)[]
  counts: StatusCounts
}

type Status = { tone: StatusTone; label: string }

/** Delivery states, in the order the counters show them; the key is the list filter. */
export const DELIVERY: { key: keyof StatusCounts; filter: string; tone: StatusTone; label: string }[] = [
  { key: 'delivered', filter: 'Delivered', tone: 'success', label: 'Delivered' },
  { key: 'enroute', filter: 'Enroute', tone: 'info', label: 'En route' },
  { key: 'accepted', filter: 'Accepted', tone: 'brand', label: 'Accepted' },
  { key: 'expired', filter: 'Expired', tone: 'warning', label: 'Expired' },
  { key: 'undelivered', filter: 'Undelivered', tone: 'danger', label: 'Undelivered' },
  { key: 'rejected', filter: 'Rejected', tone: 'danger', label: 'Rejected' },
  { key: 'failed', filter: 'failed', tone: 'danger', label: 'Failed' },
]

/** A report's free-text status as a pill. */
export function deliveryStatus(status: string | null): Status {
  const known = DELIVERY.find((item) => item.key !== 'failed' && status?.toLowerCase().startsWith(item.filter.toLowerCase()))
  return known ? { tone: known.tone, label: known.label } : { tone: 'danger', label: status ? (status.length > 40 ? `${status.slice(0, 40)}…` : status) : 'Failed' }
}

export const SMS_TYPES: Record<string, string> = {
  plain: 'SMS',
  unicode: 'Unicode SMS',
  voice: 'Voice',
  mms: 'MMS',
  whatsapp: 'WhatsApp',
  viber: 'Viber',
  otp: 'OTP',
}

export const DIRECTIONS: Record<string, string> = { outgoing: 'Sent', incoming: 'Received', api: 'API' }

export const CAMPAIGN_STATUS: Record<string, Status> = {
  new: { tone: 'neutral', label: 'New' },
  queued: { tone: 'info', label: 'Queued' },
  queuing: { tone: 'info', label: 'Queuing' },
  sending: { tone: 'brand', label: 'Sending' },
  processing: { tone: 'brand', label: 'Processing' },
  scheduled: { tone: 'info', label: 'Scheduled' },
  paused: { tone: 'warning', label: 'Paused' },
  delivered: { tone: 'success', label: 'Delivered' },
  done: { tone: 'success', label: 'Done' },
  failed: { tone: 'danger', label: 'Failed' },
  error: { tone: 'danger', label: 'Error' },
  cancelled: { tone: 'neutral', label: 'Cancelled' },
}

/** Parts per day across all message types, for the chart. */
export function dailyParts(daily: Analysis['daily']): { date: string; parts: number }[] {
  return daily.map((day) => ({
    date: day.date,
    parts: Object.entries(day).reduce((sum, [key, value]) => (key === 'date' ? sum : sum + Number(value)), 0),
  }))
}
