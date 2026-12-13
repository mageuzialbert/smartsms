import { useState } from 'react'
import { Link } from 'react-router'
import { RefreshCw, Trash2 } from 'lucide-react'
import type { ColumnDef } from '@tanstack/react-table'

import { ConfirmButton } from '@/components/confirm-button'
import { DataTable } from '@/components/data-table'
import { ExportButton } from '@/components/export-button'
import { ListToolbar } from '@/components/list-toolbar'
import { RowActions, RowActionsItem } from '@/components/row-actions'
import { BulkBar, selectColumn } from '@/components/selection'
import { StatusPill, type StatusTone } from '@/components/status-pill'
import { CELL_MUTED, CELL_PRIMARY, CellStack } from '@/components/table-cells'
import { Button } from '@/components/ui/button'
import { useListSelection, useListState } from '@/hooks/use-list-state'
import { formatDateTime, formatNumber, plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useApiAction, useApiList } from '@/lib/resource'
import { cn } from '@/lib/utils'

import { CUSTOMER_REPORTS, DELIVERY, DIRECTIONS, SMS_TYPES, deliveryStatus, type ReportRow, type ReportScope, type StatusCounts } from './api'
import { MessageDialog } from './message-dialog'

const getId = (row: ReportRow) => row.uid
const TYPE_OPTIONS = Object.entries(SMS_TYPES).map(([value, label]) => ({ value, label }))
const STATUS_OPTIONS = DELIVERY.map((item) => ({ value: item.filter, label: item.label }))

/**
 * Message history with delivery counters, filters, a detail view, delivery
 * checks, delete and export. `direction` fixes the sent or received list;
 * `campaign` shows one campaign's messages; `scope` switches to the admin's
 * view of every customer's messages.
 */
export function MessagesTable({
  direction,
  campaign,
  exportName,
  scope = CUSTOMER_REPORTS,
}: {
  direction?: 'outgoing' | 'incoming'
  campaign?: string
  exportName: string
  scope?: ReportScope
}) {
  const admin = scope.admin
  const list = useListState({ defaultSort: '-created_at', filterKeys: ['status', 'type', 'direction', 'date_from', 'date_to', 'customer', 'server'] })
  const params = { ...list.params, ...(direction ? { direction } : {}), ...(campaign ? { campaign } : {}) }
  const query = useApiList<ReportRow>(scope.api, params)
  const rows = query.data?.data
  const meta = query.data?.meta as (NonNullable<typeof query.data>['meta'] & { counts?: StatusCounts; can_delete?: boolean }) | undefined
  const canDelete = meta?.can_delete ?? false
  const { selected, setSelected, clear } = useListSelection(params, rows, getId)
  const [open, setOpen] = useState<string | null>(null)
  const remove = useApiAction((uid: string) => ['delete', `${scope.api}/${uid}`])
  const check = useApiAction((uid: string) => ['post', `${scope.api}/${uid}/dlr`])
  const batch = useApiAction((input: { action: 'destroy' | 'dlr'; ids: string[] }) => ['post', `${scope.api}/batch`, input])

  const columns: ColumnDef<ReportRow>[] = [
    selectColumn({ rows: rows ?? [], getId, getLabel: (row) => row.to ?? row.uid, selected, onChange: setSelected, noun: 'messages' }),
    {
      id: 'created_at',
      header: 'Date',
      enableSorting: true,
      cell: ({ row: { original } }) => (
        <button type="button" className="text-left hover:underline" onClick={() => setOpen(original.uid)}>
          <CellStack primary={formatDateTime(original.created_at)} secondary={`${DIRECTIONS[original.direction] ?? original.direction} · ${SMS_TYPES[original.sms_type] ?? original.sms_type}`} />
        </button>
      ),
    },
    ...(admin && !campaign
      ? [
          {
            id: 'customer',
            header: 'Customer',
            cell: ({ row: { original } }: { row: { original: ReportRow } }) =>
              original.customer ? (
                <Link to={`/admin/customers/${original.customer.uid}/show`} className="hover:underline">
                  <CellStack primary={original.customer.name} secondary={original.server?.name ?? 'No server'} />
                </Link>
              ) : (
                <span className={CELL_MUTED}>Deleted customer</span>
              ),
          } satisfies ColumnDef<ReportRow>,
        ]
      : []),
    { id: 'from', header: 'From', enableSorting: true, cell: ({ row: { original } }) => <span className={cn(CELL_PRIMARY, 'tabular-nums')}>{original.from ?? '—'}</span> },
    { id: 'to', header: 'To', enableSorting: true, cell: ({ row: { original } }) => <span className={cn(CELL_PRIMARY, 'tabular-nums')}>{original.to ?? '—'}</span> },
    { id: 'sms_count', header: 'Parts', enableSorting: true, meta: { className: 'text-right' }, cell: ({ row: { original } }) => <span className={cn(CELL_MUTED, 'tabular-nums')}>{original.sms_count}</span> },
    { id: 'cost', header: 'Cost', enableSorting: true, meta: { className: 'text-right' }, cell: ({ row: { original } }) => <span className={cn(CELL_MUTED, 'tabular-nums')}>{formatNumber(original.cost)}</span> },
    {
      id: 'status',
      header: 'Status',
      enableSorting: true,
      cell: ({ row: { original } }) => {
        const status = deliveryStatus(original.status)
        return (
          <span title={original.status ?? undefined}>
            <StatusPill tone={status.tone}>{status.label}</StatusPill>
          </span>
        )
      },
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      meta: { className: 'w-0', hideable: false },
      cell: ({ row: { original } }) => (
        <RowActions
          label={`Actions for the message to ${original.to}`}
          busy={check.isPending}
          deleteAction={
            canDelete
              ? {
                  title: 'Delete this message?',
                  description: admin ? "It is removed from the customer's history. This cannot be undone." : 'It is removed from your history. This cannot be undone.',
                  pending: remove.isPending,
                  onConfirm: (close) => remove.mutate(original.uid, toastHandlers(close)),
                }
              : undefined
          }
        >
          {original.can_check && (
            <RowActionsItem icon={RefreshCw} onSelect={() => check.mutate(original.uid, toastHandlers())}>
              Check delivery
            </RowActionsItem>
          )}
        </RowActions>
      ),
    },
  ]

  return (
    <div className="grid gap-4">
      {meta?.counts && <Counters counts={meta.counts} active={list.values.status} onPick={(value) => list.setFilter('status', value)} />}
      <DataTable
        columns={columns}
        rows={rows}
        meta={query.data?.meta}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        {...list.table}
        emptyTitle={list.filtered ? 'No message matches these filters.' : 'No message yet.'}
        emptyAction={
          list.filtered ? (
            <Button variant="outline" size="sm" onClick={list.clearFilters}>
              Clear filters
            </Button>
          ) : undefined
        }
        getRowId={getId}
        itemNoun="messages"
        toolbar={
          selected.length > 0 ? (
            <BulkBar count={selected.length} noun="messages" onClear={clear}>
              <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => batch.mutate({ action: 'dlr', ids: selected }, toastHandlers(clear))}>
                <RefreshCw />
                Check delivery
              </Button>
              {canDelete && (
                <ConfirmButton
                  title={`Delete ${plural(selected.length, 'message')}?`}
                  description={admin ? "They are removed from the customers' history. This cannot be undone." : 'They are removed from your history. This cannot be undone.'}
                  pending={batch.isPending}
                  onConfirm={(close) => batch.mutate({ action: 'destroy', ids: selected }, toastHandlers(() => (clear(), close())))}
                >
                  <Trash2 />
                  Delete
                </ConfirmButton>
              )}
            </BulkBar>
          ) : (
            <ListToolbar
              list={list}
              placeholder={admin ? 'Search numbers, status or message ID' : 'Search numbers or status'}
              dates
              filters={[
                ...(admin && !campaign
                  ? [
                      { key: 'customer', label: 'Customer', allLabel: 'All customers', options: admin.customers },
                      { key: 'server', label: 'Server', allLabel: 'All servers', options: admin.servers },
                    ]
                  : []),
                { key: 'status', label: 'Status', allLabel: 'Any status', options: STATUS_OPTIONS },
                { key: 'type', label: 'Type', allLabel: 'Any type', options: TYPE_OPTIONS },
                ...(direction || campaign
                  ? []
                  : [{ key: 'direction', label: 'Direction', allLabel: 'Sent and received', options: Object.entries(DIRECTIONS).map(([value, label]) => ({ value, label })) }]),
              ]}
              actions={<ExportButton path={`${scope.api}/export`} params={params} fileName={`${exportName}.xlsx`} />}
            />
          )
        }
      />
      <MessageDialog uid={open} onClose={() => setOpen(null)} scope={scope} />
    </div>
  )
}

/** One tile per delivery state; clicking filters the list. */
function Counters({ counts, active, onPick }: { counts: StatusCounts; active: string | null; onPick: (value: string | null) => void }) {
  return (
    // Phones: one row to swipe, so the list is not pushed a screen down.
    <div className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0 sm:pb-0 xl:grid-cols-8">
      <CounterTile label="All" value={counts.total} active={!active} onClick={() => onPick(null)} />
      {DELIVERY.map((item) => (
        <CounterTile
          key={item.key}
          label={item.label}
          value={counts[item.key]}
          tone={item.tone}
          active={active === item.filter}
          onClick={() => onPick(active === item.filter ? null : item.filter)}
        />
      ))}
    </div>
  )
}

const DOT: Record<StatusTone, string> = {
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-destructive',
  info: 'bg-info',
  brand: 'bg-brand-600',
  neutral: 'bg-ink-soft',
}

function CounterTile({ label, value, tone, active, onClick }: { label: string; value: number; tone?: StatusTone; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'glass-panel grid min-w-28 shrink-0 snap-start gap-0.5 rounded-xl px-3.5 py-2.5 text-left transition-colors hover:border-ink-soft sm:min-w-0',
        active && 'border-brand-600 ring-2 ring-brand-600/20',
      )}
    >
      <span className="flex items-center gap-1.5 text-meta font-semibold text-ink-muted">
        {tone && <span className={cn('size-2 rounded-full', DOT[tone])} aria-hidden />}
        {label}
      </span>
      <span className="text-title font-extrabold text-ink tabular-nums">{formatNumber(value)}</span>
    </button>
  )
}
