import type { StatusTone } from '@/components/status-pill'

import type { SenderIdStatus } from './api'

type Status = { tone: StatusTone; label: string }

export const SENDER_ID_STATUS: Record<SenderIdStatus, Status> = {
  active: { tone: 'success', label: 'Active' },
  pending: { tone: 'brand', label: 'Pending' },
  payment_required: { tone: 'info', label: 'Payment required' },
  expired: { tone: 'warning', label: 'Expired' },
  block: { tone: 'danger', label: 'Blocked' },
}

/** Numbers and keywords: assigned to the customer, or expired. */
export const OWNED_STATUS: Record<string, Status> = {
  assigned: { tone: 'success', label: 'Active' },
  available: { tone: 'warning', label: 'Pending' },
  expired: { tone: 'danger', label: 'Expired' },
}

export const TEMPLATE_APPROVAL: Record<string, Status> = {
  approved: { tone: 'success', label: 'Approved' },
  in_review: { tone: 'info', label: 'In review' },
  block: { tone: 'danger', label: 'Blocked' },
}
