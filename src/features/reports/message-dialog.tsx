import { Link } from 'react-router'

import { SectionLoader, ErrorState } from '@/components/states'
import { StatusPill } from '@/components/status-pill'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { formatDateTime, formatNumber } from '@/lib/format'
import { useApiGet } from '@/lib/resource'

import { CUSTOMER_REPORTS, DIRECTIONS, SMS_TYPES, deliveryStatus, type ReportDetail, type ReportScope } from './api'

/** One message: text, numbers, cost and the full status. */
export function MessageDialog({ uid, onClose, scope = CUSTOMER_REPORTS }: { uid: string | null; onClose: () => void; scope?: ReportScope }) {
  const report = useApiGet<ReportDetail>(uid ? `${scope.api}/${uid}` : null)
  const data = report.data
  return (
    <Dialog open={uid !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Message</DialogTitle>
          <DialogDescription>{data ? formatDateTime(data.created_at) : 'Loading…'}</DialogDescription>
        </DialogHeader>
        {report.isLoading && <SectionLoader />}
        {report.error && <ErrorState error={report.error} onRetry={() => report.refetch()} />}
        {data && (
          <div className="grid gap-4">
            <p className="rounded-xl border border-line bg-card px-3.5 py-3 text-body whitespace-pre-wrap text-ink">{data.message || '—'}</p>
            {data.media_url && (
              <a href={data.media_url} target="_blank" rel="noreferrer" className="text-body font-semibold text-brand-700 hover:underline">
                Open the attached media
              </a>
            )}
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-body">
              <Fact label="From">{data.from ?? '—'}</Fact>
              <Fact label="To">{data.to ?? '—'}</Fact>
              <Fact label="Direction">{DIRECTIONS[data.direction] ?? data.direction}</Fact>
              <Fact label="Type">{SMS_TYPES[data.sms_type] ?? data.sms_type}</Fact>
              <Fact label="Parts">{data.sms_count}</Fact>
              <Fact label="Cost">{formatNumber(data.cost)}</Fact>
              <Fact label="Status" wide>
                <StatusPill tone={deliveryStatus(data.status).tone}>{deliveryStatus(data.status).label}</StatusPill>
                {data.status && data.status !== deliveryStatus(data.status).label && <p className="mt-1 text-meta break-words text-ink-muted">{data.status}</p>}
              </Fact>
              {scope.admin && (
                <>
                  <Fact label="Customer">
                    {data.customer ? (
                      <Link to={`/admin/customers/${data.customer.uid}/show`} className="font-semibold text-brand-700 hover:underline" onClick={onClose}>
                        {data.customer.name}
                      </Link>
                    ) : (
                      'Deleted customer'
                    )}
                  </Fact>
                  <Fact label="Sending server">{data.server?.name ?? '—'}</Fact>
                  {data.gateway_status && data.gateway_status !== data.status && (
                    <Fact label="Gateway status" wide>
                      <span className="break-words">{data.gateway_status}</span>
                    </Fact>
                  )}
                </>
              )}
              {data.campaign && (
                <Fact label="Campaign" wide>
                  <Link to={scope.campaignLink(data.campaign)} className="font-semibold text-brand-700 hover:underline" onClick={onClose}>
                    Open the campaign
                  </Link>
                </Fact>
              )}
            </dl>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

function Fact({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <div className={wide ? 'col-span-2' : undefined}>
      <dt className="text-meta font-semibold text-ink-muted">{label}</dt>
      <dd className="mt-0.5 text-ink tabular-nums">{children}</dd>
    </div>
  )
}
