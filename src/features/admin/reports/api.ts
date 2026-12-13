/** Shapes of the admin report, campaign and invoice endpoints (API\V1\Admin\Report, Campaign, Invoice). */

import type { FieldOption } from '@/components/form/form-kit'
import type { InvoiceDetail, InvoiceRow } from '@/features/billing/api'
import type { Analysis, ReportScope, StatusCounts } from '@/features/reports/api'

type Customer = { uid: string; name: string; email: string } | null

export interface ReportOptions {
  customers: FieldOption[]
  servers: FieldOption[]
}

export interface ReportsDashboard extends Analysis {
  top_customers: { customer: Customer; messages: number; parts: number; cost: number }[]
}

/** The admin's view of message history: everyone's messages, linking to admin campaign pages. */
export function adminReportScope(options: ReportOptions | undefined): ReportScope {
  return {
    api: '/admin/reports',
    campaignLink: (uid) => `/admin/reports/campaigns/${uid}/overview`,
    admin: { customers: options?.customers ?? [], servers: options?.servers ?? [] },
  }
}

export interface AdminCampaignRow {
  uid: string
  name: string
  sms_type: string
  schedule_type: 'onetime' | 'recurring' | null
  status: string
  upload_type: string | null
  recipients: number
  delivered: number
  failed: number
  run_at: string | null
  created_at: string | null
  customer: Customer
  /** False once the campaign is done or delivered. */
  can_mark_delivered: boolean
}

export interface AdminCampaignDetail extends AdminCampaignRow {
  message: string | null
  media_url: string | null
  recurring_end: string | null
  frequency_cycle: string | null
  frequency_amount: number | null
  frequency_unit: string | null
  reason: string | null
  senders: string[]
  group_names: string[]
  counts: StatusCounts
}

export interface AdminInvoiceRow extends InvoiceRow {
  customer: Customer
  /** An offline payment waiting for an admin to approve or reject it. */
  can_approve: boolean
}

export type AdminInvoiceDetail = InvoiceDetail & AdminInvoiceRow

/** Share of `part` in `whole` as a whole percent (0 when there is nothing). */
export function percent(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0
}
