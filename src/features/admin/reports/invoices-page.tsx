import { useState } from 'react'
import { BadgeCheck, Eye, Trash2, X } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import type { ColumnDef } from '@tanstack/react-table'

import { ConfirmButton } from '@/components/confirm-button'
import { DataTable } from '@/components/data-table'
import { ListToolbar } from '@/components/list-toolbar'
import { PageHeader } from '@/components/page-header'
import { RowActions, RowActionsItem } from '@/components/row-actions'
import { BulkBar, selectColumn } from '@/components/selection'
import { StatusPill } from '@/components/status-pill'
import { CELL_MUTED, CellStack } from '@/components/table-cells'
import { Button } from '@/components/ui/button'
import { INVOICE_STATUS, INVOICE_TYPE } from '@/features/billing/api'
import { useListSelection, useListState } from '@/hooks/use-list-state'
import { formatDate, plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useApiAction, useApiGet, useApiList } from '@/lib/resource'

import type { AdminInvoiceRow, ReportOptions } from './api'
import { RejectInvoiceDialog } from './reject-invoice-dialog'

const getId = (row: AdminInvoiceRow) => row.uid
const STATUS_FILTER = Object.entries(INVOICE_STATUS).map(([value, item]) => ({ value, label: item.label }))
const TYPE_FILTER = Object.entries(INVOICE_TYPE).map(([value, label]) => ({ value, label }))

/** /admin/invoices (Blade: admin/Invoices/index): every customer's invoices; offline payments wait here for approval. */
export function AdminInvoicesPage() {
  const navigate = useNavigate()
  const list = useListState({ defaultSort: '-created_at', filterKeys: ['status', 'type', 'customer'] })
  const query = useApiList<AdminInvoiceRow>('/admin/invoices', list.params)
  const options = useApiGet<ReportOptions>('/admin/reports/options', undefined, { staleTime: 60_000 })
  const rows = query.data?.data
  const awaiting = (query.data?.meta as { awaiting?: number } | undefined)?.awaiting ?? 0
  const { selected, setSelected, clear } = useListSelection(list.params, rows, getId)
  const approve = useApiAction((uid: string) => ['post', `/admin/invoices/${uid}/approve`], ['admin'])
  const [rejecting, setRejecting] = useState<AdminInvoiceRow | null>(null)
  const remove = useApiAction((uid: string) => ['delete', `/admin/invoices/${uid}`], ['admin'])
  const batch = useApiAction((ids: string[]) => ['post', '/admin/invoices/batch', { action: 'destroy', ids }], ['admin'])
  const view = (uid: string) => `/admin/invoices/${uid}/view`

  const columns: ColumnDef<AdminInvoiceRow>[] = [
    selectColumn({ rows: rows ?? [], getId, getLabel: (row) => `#${row.number}`, selected, onChange: setSelected, noun: 'invoices' }),
    {
      id: 'id',
      header: 'Invoice',
      enableSorting: true,
      cell: ({ row: { original } }) => (
        <Link to={view(original.uid)} className="block hover:underline">
          <CellStack primary={`#${original.number}`} secondary={original.description ?? INVOICE_TYPE[original.type] ?? original.type} />
        </Link>
      ),
    },
    {
      id: 'customer',
      header: 'Customer',
      cell: ({ row: { original } }) =>
        original.customer ? (
          <Link to={`/admin/customers/${original.customer.uid}/show`} className="hover:underline" onClick={(event) => event.stopPropagation()}>
            <CellStack primary={original.customer.name} secondary={original.customer.email} />
          </Link>
        ) : (
          <span className={CELL_MUTED}>Deleted customer</span>
        ),
    },
    { id: 'type', header: 'For', enableSorting: true, cell: ({ row: { original } }) => <span className={CELL_MUTED}>{INVOICE_TYPE[original.type] ?? original.type}</span> },
    { id: 'created_at', header: 'Date', enableSorting: true, cell: ({ row: { original } }) => <span className={CELL_MUTED}>{formatDate(original.created_at)}</span> },
    {
      id: 'total_amount',
      header: () => <span className="block text-right">Total</span>,
      enableSorting: true,
      cell: ({ row: { original } }) => <span className="block text-right font-semibold tabular-nums">{original.total_label}</span>,
    },
    {
      id: 'status',
      header: 'Status',
      enableSorting: true,
      cell: ({ row: { original } }) => {
        const status = INVOICE_STATUS[original.status] ?? { label: original.status, tone: 'neutral' as const }
        return (
          <span className="flex flex-wrap items-center gap-1.5">
            <StatusPill tone={status.tone}>{status.label}</StatusPill>
            {original.can_approve && (
              <StatusPill size="sm" tone="warning">
                Awaiting approval
              </StatusPill>
            )}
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
          label={`Actions for invoice ${original.number}`}
          busy={approve.isPending}
          deleteAction={{
            title: `Delete invoice #${original.number}?`,
            description: 'It disappears from the customer’s billing history too. What it paid for is not affected.',
            pending: remove.isPending,
            onConfirm: (close) => remove.mutate(original.uid, toastHandlers(close)),
          }}
        >
          <RowActionsItem icon={Eye} to={view(original.uid)}>
            View and print
          </RowActionsItem>
          {original.can_approve && (
            <RowActionsItem icon={BadgeCheck} onSelect={() => approve.mutate(original.uid, toastHandlers())}>
              Approve payment
            </RowActionsItem>
          )}
          {original.can_approve && (
            <RowActionsItem icon={X} onSelect={() => setRejecting(original)}>
              Reject payment
            </RowActionsItem>
          )}
        </RowActions>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Billing"
        title="Invoices"
        description={awaiting ? `${plural(awaiting, 'offline payment')} waiting for approval.` : "Every customer's invoices."}
        actions={
          awaiting > 0 &&
          list.values.status !== 'pending' && (
            <Button variant="outline" onClick={() => list.setFilter('status', 'pending')}>
              Show waiting
            </Button>
          )
        }
      />
      <DataTable
        columns={columns}
        rows={rows}
        meta={query.data?.meta}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        onRowClick={(row) => navigate(view(row.uid))}
        {...list.table}
        emptyTitle={list.filtered ? 'No invoice matches these filters.' : 'No invoice yet.'}
        getRowId={getId}
        itemNoun="invoices"
        toolbar={
          selected.length > 0 ? (
            <BulkBar count={selected.length} noun="invoices" onClear={clear}>
              <ConfirmButton
                title={`Delete ${plural(selected.length, 'invoice')}?`}
                description="They disappear from the customers’ billing history too. What they paid for is not affected."
                pending={batch.isPending}
                onConfirm={(close) => batch.mutate(selected, toastHandlers(() => (clear(), close())))}
              >
                <Trash2 />
                Delete
              </ConfirmButton>
            </BulkBar>
          ) : (
            <ListToolbar
              list={list}
              placeholder="Search by description, reference or customer"
              filters={[
                { key: 'status', label: 'Status', allLabel: 'Any status', options: STATUS_FILTER },
                { key: 'type', label: 'For', allLabel: 'Anything', options: TYPE_FILTER },
                { key: 'customer', label: 'Customer', allLabel: 'All customers', options: options.data?.customers ?? [] },
              ]}
            />
          )
        }
      />
      <RejectInvoiceDialog invoice={rejecting} onClose={() => setRejecting(null)} />
    </>
  )
}
