import type { ReactNode } from 'react'
import { CheckCheck, Trash2 } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router'

import { ConfirmButton } from '@/components/confirm-button'
import { ExportButton } from '@/components/export-button'
import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { SMS_TYPES } from '@/features/reports/api'
import { CampaignStatus } from '@/features/reports/campaign-status'
import { MessagesTable } from '@/features/reports/messages-table'
import { formatDateTime, formatNumber } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useApiAction, useApiGet } from '@/lib/resource'

import { adminReportScope, percent, type AdminCampaignDetail } from './api'

const REPEAT: Record<string, string> = { daily: 'Every day', monthly: 'Every month', yearly: 'Every year' }

/** /admin/reports/campaigns/:uid/overview (Blade: admin/Reports/campaign_overview). */
export function AdminCampaignPage() {
  const { uid = '' } = useParams()
  const navigate = useNavigate()
  const campaign = useApiGet<AdminCampaignDetail>(`/admin/campaigns/${uid}`)
  const markDelivered = useApiAction(() => ['post', `/admin/campaigns/${uid}/mark-delivered`], ['admin'])
  const remove = useApiAction(() => ['delete', `/admin/campaigns/${uid}`], ['admin'])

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
        description={data.customer ? `By ${data.customer.name} (${data.customer.email})` : 'By a deleted customer'}
        actions={
          <div className="flex flex-wrap gap-2">
            {data.can_mark_delivered && (
              <ConfirmButton
                size="default"
                destructive={false}
                title="Mark this campaign as delivered?"
                description="Anything not sent yet is stopped and the campaign is marked done."
                confirmLabel="Mark as delivered"
                pending={markDelivered.isPending}
                onConfirm={(close) => markDelivered.mutate(undefined, toastHandlers(close))}
              >
                <CheckCheck />
                Mark as delivered
              </ConfirmButton>
            )}
            <ExportButton path={`/admin/campaigns/${data.uid}/export`} fileName={`campaign-${data.uid}.xlsx`} label="Export messages" />
            <ConfirmButton
              size="default"
              title={`Delete ${data.name}?`}
              description="Anything not sent yet is stopped. The messages already sent stay in the history."
              pending={remove.isPending}
              onConfirm={(close) => remove.mutate(undefined, toastHandlers(() => (close(), navigate('/admin/reports/campaigns'))))}
            >
              <Trash2 />
              Delete
            </ConfirmButton>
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
            <Fact label="Delivered">
              {formatNumber(data.counts.delivered)} ({percent(data.counts.delivered, data.counts.total)}% of sent)
            </Fact>
            <Fact label="Runs at">{formatDateTime(data.run_at ?? data.created_at)}</Fact>
            <Fact label="Repeats">{repeat}</Fact>
            {data.recurring_end && <Fact label="Until">{formatDateTime(data.recurring_end)}</Fact>}
            <Fact label="Sender">{data.senders.length ? data.senders.join(', ') : 'Default'}</Fact>
            <Fact label="Customer">
              {data.customer ? (
                <Link to={`/admin/customers/${data.customer.uid}/show`} className="font-semibold text-brand-700 hover:underline">
                  {data.customer.name}
                </Link>
              ) : (
                '—'
              )}
            </Fact>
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
        <MessagesTable campaign={data.uid} scope={adminReportScope(undefined)} exportName={`campaign-${data.uid}-messages`} />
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
