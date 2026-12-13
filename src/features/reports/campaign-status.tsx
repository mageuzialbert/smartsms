import { StatusPill } from '@/components/status-pill'

import { CAMPAIGN_STATUS } from './api'

/** The campaign's state as a pill. */
export function CampaignStatus({ status }: { status: string }) {
  const item = CAMPAIGN_STATUS[status] ?? { tone: 'neutral' as const, label: status }
  return <StatusPill tone={item.tone}>{item.label}</StatusPill>
}
