import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router'

import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { StatusPill } from '@/components/status-pill'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDate, formatDateTime, formatEndDate } from '@/lib/format'
import { useApiGet } from '@/lib/resource'

import type { SubscriptionLogs } from '../api'
import { StatusCell } from './subscriptions-page'

/** /admin/subscriptions/:uid/logs (Blade: admin/subscriptions/logs): what happened to one subscription, and its payments. */
export function SubscriptionLogsPage() {
  const { uid = '' } = useParams()
  const record = useApiGet<SubscriptionLogs>(`/admin/subscriptions/${uid}/logs`)
  const data = record.data

  return (
    <>
      <PageHeader eyebrow="Subscriptions" title={data ? `${data.customer?.name ?? 'Deleted customer'} · ${data.plan?.name ?? 'No plan'}` : 'Subscription'} />
      {record.isLoading && <PageSkeleton />}
      {record.error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={record.error} onRetry={() => record.refetch()} />
        </div>
      )}
      {data && (
        <div className="grid gap-4">
          <section className="glass-panel grid gap-4 rounded-xl p-5 sm:grid-cols-4">
            <Fact label="Customer">
              {data.customer ? (
                <Link to={`/admin/customers/${data.customer.uid}/show?tab=plan`} className="font-semibold hover:underline">
                  {data.customer.name}
                </Link>
              ) : (
                '—'
              )}
            </Fact>
            <Fact label="Plan">{data.plan ? `${data.plan.name} · ${data.plan.price}` : '—'}</Fact>
            <Fact label="Status">
              <StatusCell status={data.status} />
            </Fact>
            <Fact label="Period">
              {formatDate(data.started_at)} – {formatEndDate(data.ends_at)}
            </Fact>
          </section>

          <section className="glass-panel rounded-xl p-5" aria-labelledby="payments-heading">
            <h2 id="payments-heading" className="mb-3 text-title font-semibold text-ink">
              Payments and changes
            </h2>
            {data.transactions.length === 0 ? (
              <p className="py-6 text-center text-body text-ink-muted">None yet.</p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-line-soft">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>What</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>When</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.transactions.map((item) => (
                      <TableRow key={item.uid}>
                        <TableCell className="text-ink">{item.title}</TableCell>
                        <TableCell className="tabular-nums">{item.amount}</TableCell>
                        <TableCell>
                          <StatusPill tone={item.status === 'success' ? 'success' : item.status === 'failed' ? 'danger' : 'neutral'}>{item.status}</StatusPill>
                        </TableCell>
                        <TableCell className="text-meta text-ink-muted">{formatDateTime(item.created_at)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </section>

          <section className="glass-panel rounded-xl p-5" aria-labelledby="log-heading">
            <h2 id="log-heading" className="mb-3 text-title font-semibold text-ink">
              History
            </h2>
            {data.logs.length === 0 ? (
              <p className="py-6 text-center text-body text-ink-muted">Nothing recorded.</p>
            ) : (
              <ol className="grid gap-2">
                {data.logs.map((log, index) => (
                  <li key={index} className="flex flex-wrap items-baseline gap-x-3">
                    <span className="w-40 shrink-0 text-meta text-ink-soft tabular-nums">{formatDateTime(log.created_at)}</span>
                    <span className="min-w-0 flex-1 text-body text-ink">{log.message}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      )}
    </>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-meta font-medium text-ink-soft">{label}</p>
      <div className="mt-0.5 text-body text-ink">{children}</div>
    </div>
  )
}
