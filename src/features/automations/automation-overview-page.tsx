import type { ReactNode } from 'react'
import { Pause, Play, Send, Trash2 } from 'lucide-react'
import { useNavigate, useParams } from 'react-router'
import type { ColumnDef } from '@tanstack/react-table'

import { ConfirmButton } from '@/components/confirm-button'
import { DataTable } from '@/components/data-table'
import { ListToolbar } from '@/components/list-toolbar'
import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { StatusPill } from '@/components/status-pill'
import { CELL_MUTED } from '@/components/table-cells'
import { Button } from '@/components/ui/button'
import { SMS_TYPES } from '@/features/reports/api'
import { useListState } from '@/hooks/use-list-state'
import { formatDateTime, formatNumber } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useApiAction, useApiGet, useApiList } from '@/lib/resource'

import { AUTOMATION_STATUS, type AutomationContact, type AutomationDetail } from './api'

/** /automations/:uid/show: what an automation does and who it reached (Blade: customer/Automations/overview). */
export function AutomationOverviewPage() {
  const { uid = '' } = useParams()
  const navigate = useNavigate()
  const automation = useApiGet<AutomationDetail>(`/automations/${uid}`)
  const toggle = useApiAction((action: 'enable' | 'disable') => ['post', `/automations/${uid}/${action}`], ['automations'])
  const remove = useApiAction(() => ['delete', `/automations/${uid}`], ['automations'])

  if (automation.isLoading) return <PageSkeleton />
  if (automation.error || !automation.data) {
    return (
      <div className="glass-panel rounded-xl">
        <ErrorState error={automation.error} onRetry={() => automation.refetch()} />
      </div>
    )
  }
  const data = automation.data
  const status = AUTOMATION_STATUS[data.status] ?? { tone: 'neutral' as const, label: data.status }
  const running = data.status === 'active'

  return (
    <>
      <PageHeader
        eyebrow="Automation"
        title={data.name}
        actions={
          <>
            <Button variant="outline" disabled={toggle.isPending} onClick={() => toggle.mutate(running ? 'disable' : 'enable', toastHandlers())}>
              {running ? <Pause /> : <Play />}
              {running ? 'Pause' : 'Resume'}
            </Button>
            <ConfirmButton
              title={`Delete ${data.name}?`}
              description="The automation stops and its send history is removed."
              pending={remove.isPending}
              onConfirm={(close) =>
                remove.mutate(
                  undefined,
                  toastHandlers(() => {
                    close()
                    navigate('/automations')
                  }),
                )
              }
            >
              <Trash2 />
              Delete
            </ConfirmButton>
          </>
        }
      />
      <div className="grid gap-4">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <Tile label="Contacts" value={data.contacts} />
          <Tile label="Delivered" value={data.delivered} />
          <Tile label="Failed" value={data.failed} />
          <Tile label="Not sent yet" value={data.pending} />
        </div>
        <section className="glass-panel grid gap-5 rounded-xl p-5 md:grid-cols-[1fr_1.3fr] md:p-6">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-body">
            <Fact label="Status">
              <StatusPill tone={status.tone}>{status.label}</StatusPill>
            </Fact>
            <Fact label="Type">{SMS_TYPES[data.sms_type] ?? data.sms_type}</Fact>
            <Fact label="Group">{data.group ?? 'Deleted group'}</Fact>
            <Fact label="Sends">{whenText(data)}</Fact>
            <Fact label="Sender" wide>
              {data.senders.length ? data.senders.join(', ') : 'Default'}
            </Fact>
            <Fact label="Created">{formatDateTime(data.created_at)}</Fact>
            {data.reason && (
              <Fact label="Note" wide>
                {data.reason}
              </Fact>
            )}
          </dl>
          <div className="grid content-start gap-1.5">
            <span className="text-meta font-semibold text-ink-muted">Message</span>
            <p className="rounded-xl border border-line bg-card px-3.5 py-3 text-body whitespace-pre-wrap text-ink">{data.message || '—'}</p>
          </div>
        </section>
        <Contacts uid={data.uid} running={running} />
      </div>
    </>
  )
}

function whenText(data: AutomationDetail): string {
  const day = !data.before || data.before.startsWith('0 ') ? 'On the birthday' : `${data.before} before`
  return `${day} at ${data.at ?? '—'}${data.timezone ? ` (${data.timezone.replace(/_/g, ' ')})` : ''}`
}

function Contacts({ uid, running }: { uid: string; running: boolean }) {
  const list = useListState({ defaultSort: 'phone' })
  const query = useApiList<AutomationContact>(`/automations/${uid}/contacts`, list.params)
  const send = useApiAction((contact: string) => ['post', `/automations/${uid}/contacts/${contact}/send`], ['automations'])

  const columns: ColumnDef<AutomationContact>[] = [
    { id: 'phone', header: 'Phone', enableSorting: true, cell: ({ row: { original } }) => <span className="tabular-nums">+{original.phone}</span> },
    {
      id: 'triggered_at',
      header: 'Last sent',
      enableSorting: true,
      cell: ({ row: { original } }) => <span className={CELL_MUTED}>{original.triggered_at ? formatDateTime(original.triggered_at) : 'Not yet'}</span>,
    },
    {
      id: 'status',
      header: 'Result',
      cell: ({ row: { original } }) => <span className="line-clamp-1 max-w-xs text-ink">{original.status ?? '—'}</span>,
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      meta: { className: 'w-0', hideable: false },
      cell: ({ row: { original } }) => (
        <ConfirmButton
          title={`Send to +${original.phone} now?`}
          description="The birthday message goes out to this contact right away, whatever the date."
          pending={send.isPending}
          destructive={false}
          confirmLabel="Send now"
          onConfirm={(close) => send.mutate(original.uid, toastHandlers(close))}
        >
          <Send />
          Send now
        </ConfirmButton>
      ),
    },
  ]

  return (
    <DataTable
      columns={running ? columns : columns.filter((column) => column.id !== 'actions')}
      rows={query.data?.data}
      meta={query.data?.meta}
      isLoading={query.isLoading}
      isFetching={query.isFetching}
      error={query.error}
      onRetry={() => query.refetch()}
      {...list.table}
      emptyTitle={list.filtered ? 'No contact matches.' : 'This group has no contact.'}
      getRowId={(row) => row.uid}
      itemNoun="contacts"
      toolbar={<ListToolbar list={list} placeholder="Search numbers" />}
    />
  )
}

function Tile({ label, value }: { label: string; value: number }) {
  return (
    <div className="glass-panel grid gap-0.5 rounded-xl px-4 py-3">
      <span className="text-meta font-semibold text-ink-muted">{label}</span>
      <span className="text-figure font-extrabold text-ink tabular-nums">{formatNumber(value)}</span>
    </div>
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
