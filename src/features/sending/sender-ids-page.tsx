import { CreditCard, Plus, Trash2 } from 'lucide-react'
import { Link } from 'react-router'
import type { ColumnDef } from '@tanstack/react-table'

import { ConfirmButton } from '@/components/confirm-button'
import { DataTable } from '@/components/data-table'
import { ListToolbar } from '@/components/list-toolbar'
import { PageHeader } from '@/components/page-header'
import { RowActions } from '@/components/row-actions'
import { BulkBar, selectColumn } from '@/components/selection'
import { StatusPill } from '@/components/status-pill'
import { CELL_MUTED, CellStack } from '@/components/table-cells'
import { Button } from '@/components/ui/button'
import { useListSelection, useListState } from '@/hooks/use-list-state'
import { formatDate, plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useCan } from '@/lib/permissions'
import { useApiAction, useApiList } from '@/lib/resource'

import type { SenderIdRow } from './api'
import { PriceCell } from './billing-cells'
import { SENDER_ID_STATUS } from './statuses'

const getId = (row: SenderIdRow) => row.uid

/** /senderid: the customer's sender IDs (Blade: customer/SenderID/index). */
export function SenderIdsPage() {
  const can = useCan()
  const list = useListState({ defaultSort: '-created_at' })
  const query = useApiList<SenderIdRow>('/sender-ids', list.params)
  const rows = query.data?.data
  const { selected, setSelected, clear } = useListSelection(list.params, rows, getId)
  const remove = useApiAction((uid: string) => ['delete', `/sender-ids/${uid}`])
  const batch = useApiAction((ids: string[]) => ['post', '/sender-ids/batch', { action: 'destroy', ids }])
  const canDelete = can('delete_sender_id')
  const canRequest = can('create_sender_id')
  const plansAvailable = (query.data?.meta as { plans_available?: boolean } | undefined)?.plans_available ?? true

  const columns: ColumnDef<SenderIdRow>[] = [
    ...(canDelete ? [selectColumn({ rows: rows ?? [], getId, getLabel: (row) => row.sender_id, selected, onChange: setSelected, noun: 'sender IDs' })] : []),
    {
      id: 'sender_id',
      header: 'Sender ID',
      enableSorting: true,
      cell: ({ row: { original } }) => <CellStack primary={original.sender_id} secondary={original.description} />,
    },
    {
      id: 'price',
      header: 'Price',
      enableSorting: true,
      cell: ({ row: { original } }) => <PriceCell item={original} />,
    },
    {
      id: 'status',
      header: 'Status',
      enableSorting: true,
      cell: ({ row: { original } }) => {
        const status = SENDER_ID_STATUS[original.status] ?? { tone: 'neutral' as const, label: original.status }
        return <StatusPill tone={status.tone}>{status.label}</StatusPill>
      },
    },
    {
      id: 'validity_date',
      header: 'Valid until',
      enableSorting: true,
      cell: ({ row: { original } }) => <span className={CELL_MUTED}>{original.status === 'active' ? formatDate(original.validity_date) : '—'}</span>,
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      meta: { className: 'w-0', hideable: false },
      cell: ({ row: { original } }) => (
        <div className="flex items-center justify-end gap-1">
          {original.can_pay && (
            <Button asChild size="sm" variant="outline">
              <Link to={`/senderid/${original.uid}/pay`}>
                <CreditCard />
                {original.status === 'expired' ? 'Renew' : 'Pay'}
              </Link>
            </Button>
          )}
          {canDelete && (
            <RowActions
              label={`Actions for ${original.sender_id}`}
              deleteAction={{
                title: `Delete ${original.sender_id}?`,
                description: 'You can no longer send from it, and templates that use it lose it. This cannot be undone.',
                pending: remove.isPending,
                onConfirm: (close) => remove.mutate(original.uid, toastHandlers(close)),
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
        title="Sender IDs"
        actions={
          canRequest &&
          plansAvailable && (
            <Button asChild>
              <Link to="/senderid/request">
                <Plus />
                Request sender ID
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
        emptyTitle={list.filtered ? 'No sender ID matches these filters.' : 'You have no sender ID yet.'}
        emptyAction={
          list.filtered ? (
            <Button variant="outline" size="sm" onClick={list.clearFilters}>
              Clear filters
            </Button>
          ) : undefined
        }
        getRowId={getId}
        itemNoun="sender IDs"
        toolbar={
          selected.length > 0 ? (
            <BulkBar count={selected.length} noun="sender IDs" onClear={clear}>
              <ConfirmButton
                title={`Delete ${plural(selected.length, 'sender ID')}?`}
                description="You can no longer send from them. This cannot be undone."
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
              placeholder="Search sender IDs"
              filters={[
                {
                  key: 'status',
                  label: 'Status',
                  allLabel: 'Any status',
                  options: Object.entries(SENDER_ID_STATUS).map(([value, item]) => ({ value, label: item.label })),
                },
              ]}
            />
          )
        }
      />
      {!plansAvailable && canRequest && (
        <p className="mt-3 text-meta text-ink-muted">New sender IDs cannot be requested yet: the administrator has not set up any sender ID plan.</p>
      )}
    </>
  )
}
