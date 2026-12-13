import { CreditCard, ShoppingCart, Undo2 } from 'lucide-react'
import { Link } from 'react-router'
import type { ColumnDef } from '@tanstack/react-table'

import { ConfirmButton } from '@/components/confirm-button'
import { DataTable } from '@/components/data-table'
import { ListToolbar } from '@/components/list-toolbar'
import { PageHeader } from '@/components/page-header'
import { RowActions } from '@/components/row-actions'
import { BulkBar, selectColumn } from '@/components/selection'
import { StatusPill } from '@/components/status-pill'
import { CELL_MUTED, CELL_PRIMARY } from '@/components/table-cells'
import { Button } from '@/components/ui/button'
import { useListSelection, useListState } from '@/hooks/use-list-state'
import { formatDate, plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useCan } from '@/lib/permissions'
import { useApiAction, useApiList } from '@/lib/resource'

import type { NumberRow } from './api'
import { Capabilities, PriceCell } from './billing-cells'
import { OWNED_STATUS } from './statuses'

const getId = (row: NumberRow) => row.uid
const STATUS_FILTER = [
  { value: 'assigned', label: 'Active' },
  { value: 'expired', label: 'Expired' },
]

/** /numbers: the phone numbers the customer has bought (Blade: customer/Numbers/index). */
export function NumbersPage() {
  const can = useCan()
  const list = useListState({ defaultSort: '-created_at' })
  const query = useApiList<NumberRow>('/numbers', list.params)
  const rows = query.data?.data
  const canRelease = can('release_numbers')
  const { selected, setSelected, clear } = useListSelection(list.params, rows, getId)
  const release = useApiAction((uid: string) => ['post', `/numbers/${uid}/release`])
  const batch = useApiAction((ids: string[]) => ['post', '/numbers/batch', { action: 'release', ids }])

  const columns: ColumnDef<NumberRow>[] = [
    ...(canRelease ? [selectColumn({ rows: rows ?? [], getId, getLabel: (row) => row.number, selected, onChange: setSelected, noun: 'numbers' })] : []),
    { id: 'number', header: 'Number', enableSorting: true, cell: ({ row: { original } }) => <span className={`${CELL_PRIMARY} tabular-nums`}>{original.number}</span> },
    { id: 'capabilities', header: 'Use for', cell: ({ row: { original } }) => <Capabilities list={original.capabilities} /> },
    { id: 'price', header: 'Price', cell: ({ row: { original } }) => <PriceCell item={original} /> },
    {
      id: 'status',
      header: 'Status',
      enableSorting: true,
      cell: ({ row: { original } }) => {
        const status = OWNED_STATUS[original.status] ?? { tone: 'neutral' as const, label: original.status }
        return <StatusPill tone={status.tone}>{status.label}</StatusPill>
      },
    },
    {
      id: 'validity_date',
      header: 'Valid until',
      enableSorting: true,
      cell: ({ row: { original } }) => <span className={CELL_MUTED}>{original.validity_date ? formatDate(original.validity_date) : 'No expiry'}</span>,
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      meta: { className: 'w-0', hideable: false },
      cell: ({ row: { original } }) => (
        <div className="flex items-center justify-end gap-1">
          {original.can_pay && (
            <Button asChild size="sm" variant="outline">
              <Link to={`/numbers/${original.uid}/pay`}>
                <CreditCard />
                Renew
              </Link>
            </Button>
          )}
          {canRelease && (
            <RowActions
              label={`Actions for ${original.number}`}
              deleteAction={{
                label: 'Release',
                confirmLabel: 'Release',
                title: `Release ${original.number}?`,
                description: 'The number goes back on sale and you can no longer send or receive with it.',
                pending: release.isPending,
                onConfirm: (close) => release.mutate(original.uid, toastHandlers(close)),
              }}
            />
          )}
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Sending"
        title="Numbers"
        actions={
          can('buy_numbers') && (
            <Button asChild>
              <Link to="/numbers/buy">
                <ShoppingCart />
                Buy a number
              </Link>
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
        {...list.table}
        emptyTitle={list.filtered ? 'No number matches these filters.' : 'You have no number yet.'}
        emptyAction={
          list.filtered ? (
            <Button variant="outline" size="sm" onClick={list.clearFilters}>
              Clear filters
            </Button>
          ) : undefined
        }
        getRowId={getId}
        itemNoun="numbers"
        toolbar={
          selected.length > 0 ? (
            <BulkBar count={selected.length} noun="numbers" onClear={clear}>
              <ConfirmButton
                title={`Release ${plural(selected.length, 'number')}?`}
                description="They go back on sale and you can no longer use them."
                confirmLabel="Release"
                pending={batch.isPending}
                onConfirm={(close) => batch.mutate(selected, toastHandlers(() => (clear(), close())))}
              >
                <Undo2 />
                Release
              </ConfirmButton>
            </BulkBar>
          ) : (
            <ListToolbar list={list} placeholder="Search numbers" filters={[{ key: 'status', label: 'Status', allLabel: 'Any status', options: STATUS_FILTER }]} />
          )
        }
      />
    </>
  )
}
