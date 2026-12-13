import type { ReactNode } from 'react'
import { Pause, Pencil, Play, RotateCcw } from 'lucide-react'
import { Link, useParams } from 'react-router'

import { ExportButton } from '@/components/export-button'
import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { Button } from '@/components/ui/button'
import { formatDateTime, formatNumber } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useApiAction, useApiGet } from '@/lib/resource'

import { SMS_TYPES, type CampaignDetail } from './api'
import { CampaignStatus } from './campaign-status'
import { MessagesTable } from './messages-table'

const REPEAT: Record<string, string> = { daily: 'Every day', monthly: 'Every month', yearly: 'Every year' }

/** /reports/campaigns/:uid/overview (Blade: customer/Campaigns/overview). */
export function CampaignOverviewPage() {
  const { uid = '' } = useParams()
  const campaign = useApiGet<CampaignDetail>(`/campaigns/${uid}`)
  const run = useApiAction((action: 'pause' | 'restart' | 'resend') => ['post', `/campaigns/${uid}/${action}`], ['campaigns', 'reports'])

  if (campaign.isLoading) return <PageSkeleton />
  if (campaign.error || !campaign.data) {
    return (
      <div className="glass-panel rounded-xl">
        <ErrorState error={campaign.error} onRetry={() => campaign.refetch()} />
      </div>
    )
  }
  const data = campaign.data
  const repeat = data.schedule_type === 'recurring' ? (data.frequency_cycle === 'custom' ? `Every ${data.frequency_amount} ${data.frequency_unit}(s)` : (REPEAT[data.frequency_cycle ?? ''] ?? 'Repeats')) : 'Once'

  return (
    <>
      <PageHeader
        eyebrow="Campaign"
        title={data.name}
        actions={
          <div className="flex flex-wrap gap-2">
            {data.can_pause && (
              <Button variant="outline" disabled={run.isPending} onClick={() => run.mutate('pause', toastHandlers())}>
                <Pause />
                Pause
              </Button>
            )}
            {data.can_restart && (
              <Button variant="outline" disabled={run.isPending} onClick={() => run.mutate('restart', toastHandlers())}>
                <Play />
                Restart
              </Button>
            )}
            {data.can_resend && (
              <Button variant="outline" disabled={run.isPending} onClick={() => run.mutate('resend', toastHandlers())}>
                <RotateCcw />
                Resend to undelivered
              </Button>
            )}
            <ExportButton path={`/campaigns/${data.uid}/export`} fileName={`campaign-${data.uid}.xlsx`} label="Export messages" />
            {data.can_edit && (
              <Button asChild>
                <Link to={`/reports/campaigns/${data.uid}/edit`}>
                  <Pencil />
                  Edit
                </Link>
              </Button>
            )}
          </div>
        }
      />
      <div className="grid gap-4">
        <section className="glass-panel grid gap-5 rounded-xl p-5 md:grid-cols-[1fr_1.3fr] md:p-6">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-body">
            <Fact label="Status">
              <CampaignStatus status={data.status} />
            </Fact>
            <Fact label="Type">{SMS_TYPES[data.sms_type] ?? data.sms_type}</Fact>
            <Fact label="Recipients">{formatNumber(data.recipients)}</Fact>
            <Fact label="Delivered">{formatNumber(data.delivered)}</Fact>
            <Fact label="Runs at">{formatDateTime(data.run_at ?? data.created_at)}</Fact>
            <Fact label="Repeats">{repeat}</Fact>
            {data.recurring_end && <Fact label="Until">{formatDateTime(data.recurring_end)}</Fact>}
            <Fact label="Sender">{data.senders.length ? data.senders.join(', ') : 'Default'}</Fact>
            <Fact label="Groups" wide>
              {data.group_names.length ? data.group_names.join(', ') : data.upload_type === 'file' ? 'Sent from a file' : '—'}
            </Fact>
            {data.reason && (
              <Fact label="Note" wide>
                {data.reason}
              </Fact>
            )}
          </dl>
          <div className="grid content-start gap-1.5">
            <span className="text-meta font-semibold text-ink-muted">Message</span>
            <p className="rounded-xl border border-line bg-card px-3.5 py-3 text-body whitespace-pre-wrap text-ink">{data.message || '—'}</p>
            {data.media_url && (
              <a href={data.media_url} target="_blank" rel="noreferrer" className="text-body font-semibold text-brand-700 hover:underline">
                Open the attached media
              </a>
            )}
          </div>
        </section>
        <MessagesTable campaign={data.uid} exportName={`campaign-${data.uid}-messages`} />
      </div>
    </>
  )
}

function Fact({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={wide ? 'col-span-2' : undefined}>
      <dt className="text-meta font-semibold text-ink-muted">{label}</dt>
      <dd className="mt-0.5 text-ink">{children}</dd>
    </div>
  )
}
