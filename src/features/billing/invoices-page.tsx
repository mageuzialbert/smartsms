import { Eye } from 'lucide-react'
import { Link } from 'react-router'
import type { ColumnDef } from '@tanstack/react-table'

import { DataTable } from '@/components/data-table'
import { ListToolbar } from '@/components/list-toolbar'
import { PageHeader } from '@/components/page-header'
import { RowActions, RowActionsItem } from '@/components/row-actions'
import { StatusPill } from '@/components/status-pill'
import { CELL_MUTED, CellStack } from '@/components/table-cells'
import { Button } from '@/components/ui/button'
import { useListState } from '@/hooks/use-list-state'
import { formatDate } from '@/lib/format'
import { useApiList } from '@/lib/resource'

import { INVOICE_STATUS, INVOICE_TYPE, type InvoiceRow } from './api'

const STATUS_FILTER = Object.entries(INVOICE_STATUS).map(([value, item]) => ({ value, label: item.label }))
const TYPE_FILTER = Object.entries(INVOICE_TYPE).map(([value, label]) => ({ value, label }))

/** /invoices: what the customer has been billed (Blade: customer/Accounts/_invoices). */
export function InvoicesPage() {
  const list = useListState({ defaultSort: '-created_at', filterKeys: ['status', 'type'] })
  const query = useApiList<InvoiceRow>('/invoices', list.params)

  const columns: ColumnDef<InvoiceRow>[] = [
    {
      id: 'id',
      header: 'Invoice',
      enableSorting: true,
      cell: ({ row: { original } }) => (
        <Link to={`/invoices/${original.uid}`} className="block hover:underline">
          <CellStack primary={`#${original.number}`} secondary={original.description ?? INVOICE_TYPE[original.type] ?? original.type} />
        </Link>
      ),
    },
    {
      id: 'type',
      header: 'For',
      enableSorting: true,
      cell: ({ row: { original } }) => <span className={CELL_MUTED}>{INVOICE_TYPE[original.type] ?? original.type}</span>,
    },
    {
      id: 'created_at',
      header: 'Date',
      enableSorting: true,
      cell: ({ row: { original } }) => <span className={CELL_MUTED}>{formatDate(original.created_at)}</span>,
    },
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
        return <StatusPill tone={status.tone}>{status.label}</StatusPill>
      },
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      meta: { className: 'w-0', hideable: false },
      cell: ({ row: { original } }) => (
        <RowActions label={`Actions for invoice ${original.number}`}>
          <RowActionsItem icon={Eye} to={`/invoices/${original.uid}`}>
            View and print
          </RowActionsItem>
        </RowActions>
      ),
    },
  ]

  return (
    <>
      <PageHeader eyebrow="Billing" title="Invoices" />
      <DataTable
        columns={columns}
        rows={query.data?.data}
        meta={query.data?.meta}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        {...list.table}
        emptyTitle={list.filtered ? 'No invoice matches these filters.' : 'You have no invoice yet.'}
        emptyAction={
          list.filtered && (
            <Button variant="outline" size="sm" onClick={list.clearFilters}>
              Clear filters
            </Button>
          )
        }
        getRowId={(row) => row.uid}
        itemNoun="invoices"
        toolbar={
          <ListToolbar
            list={list}
            placeholder="Search invoices"
            filters={[
              { key: 'status', label: 'Status', allLabel: 'Any status', options: STATUS_FILTER },
              { key: 'type', label: 'For', allLabel: 'Anything', options: TYPE_FILTER },
            ]}
          />
        }
      />
    </>
  )
}
