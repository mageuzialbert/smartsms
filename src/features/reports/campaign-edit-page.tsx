import { Navigate, useParams } from 'react-router'

import { ErrorState, PageSkeleton } from '@/components/states'
import { ComposerPage } from '@/features/compose/composer-page'

import type { CampaignDetail } from './api'
import { useApiGet } from '@/lib/resource'

/** /reports/campaigns/:uid/edit (Blade: customer/Campaigns/edit), the campaign builder started from the saved campaign. */
export function CampaignEditPage() {
  const { uid = '' } = useParams()
  const campaign = useApiGet<CampaignDetail>(`/campaigns/${uid}`)

  if (campaign.isLoading) return <PageSkeleton />
  if (campaign.error || !campaign.data) {
    return (
      <div className="glass-panel rounded-xl">
        <ErrorState error={campaign.error} onRetry={() => campaign.refetch()} />
      </div>
    )
  }
  const data = campaign.data
  if (!data.can_edit || !data.channel) return <Navigate to={`/reports/campaigns/${uid}/overview`} replace />
  return <ComposerPage channel={data.channel} mode="campaign" edit={data} />
}
