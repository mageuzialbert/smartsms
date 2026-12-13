import { Pencil, Plus, Trash2 } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import type { ColumnDef } from '@tanstack/react-table'

import { ConfirmButton } from '@/components/confirm-button'
import { DataTable } from '@/components/data-table'
import { ListToolbar } from '@/components/list-toolbar'
import { PageHeader } from '@/components/page-header'
import { RowActions, RowActionsItem } from '@/components/row-actions'
import { BulkBar, selectColumn } from '@/components/selection'
import { StatusPill } from '@/components/status-pill'
import { CELL_MUTED } from '@/components/table-cells'
import { Button } from '@/components/ui/button'
import { useListSelection, useListState } from '@/hooks/use-list-state'
import { formatDate, formatNumber, plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useCan } from '@/lib/permissions'
import { useApiAction, useApiList } from '@/lib/resource'

import { readShare, type AdminAnnouncementRow } from '../api'

const getId = (row: AdminAnnouncementRow) => row.uid
const TYPE_FILTER = [
  { value: 'email', label: 'In the app / email' },
  { value: 'sms', label: 'SMS' },
]

/** /admin/announcements (Blade: admin/announcements/index): messages shown to customers in their app. */
export function AdminAnnouncementsPage() {
  const can = useCan()
  const navigate = useNavigate()
  const list = useListState({ defaultSort: '-created_at', filterKeys: ['type'] })
  const query = useApiList<AdminAnnouncementRow>('/admin/announcements', list.params)
  const rows = query.data?.data
  const { selected, setSelected, clear } = useListSelection(list.params, rows, getId)
  const batch = useApiAction((ids: string[]) => ['post', '/admin/announcements/batch', { action: 'destroy', ids }], ['admin'])
  const remove = useApiAction((uid: string) => ['delete', `/admin/announcements/${uid}`], ['admin'])
  const canEdit = can('edit announcement')
  const canDelete = can('delete announcement')

  const columns: ColumnDef<AdminAnnouncementRow>[] = [
    ...(canDelete ? [selectColumn({ rows: rows ?? [], getId, getLabel: (row) => row.title, selected, onChange: setSelected, noun: 'announcements' })] : []),
    {
      id: 'title',
      header: 'Title',
      enableSorting: true,
      cell: ({ row: { original } }) => <span className="text-body font-semibold text-ink">{original.title}</span>,
    },
    {
      id: 'type',
      header: 'Sent by',
      cell: ({ row: { original } }) => <StatusPill tone={original.type === 'sms' ? 'info' : 'brand'}>{original.type === 'sms' ? 'SMS' : 'App / email'}</StatusPill>,
    },
    {
      id: 'read',
      header: 'Read',
      meta: { className: 'text-right' },
      cell: ({ row: { original } }) => {
        const share = readShare(original)
        return (
          <span className="text-body text-ink tabular-nums">
            {formatNumber(original.read)} / {formatNumber(original.recipients)}
            {share !== null && <span className="ml-1.5 text-meta text-ink-muted">{share}%</span>}
          </span>
        )
      },
    },
    {
      id: 'created_at',
      header: 'Sent',
      enableSorting: true,
      cell: ({ row: { original } }) => <span className={CELL_MUTED}>{formatDate(original.created_at)}</span>,
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      meta: { className: 'w-0', hideable: false },
      cell: ({ row: { original } }) => (
        <RowActions
          label={`Actions for ${original.title}`}
          deleteAction={
            canDelete
              ? {
                  title: `Delete “${original.title}”?`,
                  description: 'Customers no longer see it.',
                  pending: remove.isPending,
                  onConfirm: (close) => remove.mutate(original.uid, toastHandlers(close)),
                }
              : undefined
          }
        >
          {canEdit && (
            <RowActionsItem icon={Pencil} to={`/admin/announcements/${original.uid}/edit`}>
              Edit
            </RowActionsItem>
          )}
        </RowActions>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Customers"
        title="Announcements"
        actions={
          can('create announcement') && (
            <Button asChild>
              <Link to="/admin/announcements/create">
                <Plus />
                New announcement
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
        onRowClick={canEdit ? (row) => navigate(`/admin/announcements/${row.uid}/edit`) : undefined}
        emptyTitle={list.filtered ? 'No announcement matches these filters.' : 'No announcement yet.'}
        getRowId={getId}
        itemNoun="announcements"
        toolbar={
          selected.length > 0 ? (
            <BulkBar count={selected.length} noun="announcements" onClear={clear}>
              <ConfirmButton
                title={`Delete ${plural(selected.length, 'announcement')}?`}
                description="Customers no longer see them."
                pending={batch.isPending}
                onConfirm={(close) => batch.mutate(selected, toastHandlers(() => (clear(), close())))}
              >
                <Trash2 />
                Delete
              </ConfirmButton>
            </BulkBar>
          ) : (
            <ListToolbar list={list} placeholder="Search by title or text" filters={[{ key: 'type', label: 'Sent by', allLabel: 'Any way', options: TYPE_FILTER }]} />
          )
        }
      />
    </>
  )
}
