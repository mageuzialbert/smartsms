import { CreditCard, Pencil, Plus, ShoppingCart, Undo2 } from 'lucide-react'
import { Link } from 'react-router'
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
import { useListSelection, useListState } from '@/hooks/use-list-state'
import { formatDate, plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useCan } from '@/lib/permissions'
import { useApiAction, useApiList } from '@/lib/resource'

import type { KeywordRow } from './api'
import { PriceCell } from './billing-cells'
import { OWNED_STATUS } from './statuses'

const getId = (row: KeywordRow) => row.uid
const STATUS_FILTER = [
  { value: 'assigned', label: 'Active' },
  { value: 'expired', label: 'Expired' },
]

/** What a keyword answers with: text, voice and/or a picture. */
function replies(row: KeywordRow): string {
  const kinds = [row.reply_text && 'Text', row.reply_voice && 'Voice', row.reply_mms && 'Picture'].filter(Boolean)
  return kinds.length ? kinds.join(' · ') : '—'
}

/** /keywords: the customer's keywords (Blade: customer/keywords/index). */
export function KeywordsPage() {
  const can = useCan()
  const list = useListState({ defaultSort: '-created_at' })
  const query = useApiList<KeywordRow>('/keywords', list.params)
  const rows = query.data?.data
  const canRelease = can('release_keywords')
  const canEdit = can('update_keywords')
  const { selected, setSelected, clear } = useListSelection(list.params, rows, getId)
  const release = useApiAction((uid: string) => ['post', `/keywords/${uid}/release`])
  const batch = useApiAction((ids: string[]) => ['post', '/keywords/batch', { action: 'release', ids }])

  const columns: ColumnDef<KeywordRow>[] = [
    ...(canRelease ? [selectColumn({ rows: rows ?? [], getId, getLabel: (row) => row.keyword_name, selected, onChange: setSelected, noun: 'keywords' })] : []),
    {
      id: 'keyword_name',
      header: 'Keyword',
      enableSorting: true,
      cell: ({ row: { original } }) =>
        canEdit ? (
          <Link to={`/keywords/${original.uid}/show`} className="hover:underline">
            <CellStack primary={original.keyword_name} secondary={original.title} />
          </Link>
        ) : (
          <CellStack primary={original.keyword_name} secondary={original.title} />
        ),
    },
    { id: 'sender_id', header: 'Sender', cell: ({ row: { original } }) => <span className={CELL_MUTED}>{original.sender_id ?? '—'}</span> },
    { id: 'replies', header: 'Replies with', cell: ({ row: { original } }) => <span className={CELL_MUTED}>{replies(original)}</span> },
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
              <Link to={`/keywords/${original.uid}/pay`}>
                <CreditCard />
                Renew
              </Link>
            </Button>
          )}
          {(canEdit || canRelease) && (
            <RowActions
              label={`Actions for ${original.keyword_name}`}
              deleteAction={
                canRelease
                  ? {
                      label: 'Release',
                      confirmLabel: 'Release',
                      title: `Release ${original.keyword_name}?`,
                      description: 'Messages with this keyword will no longer reach you, and the keyword goes back on sale.',
                      pending: release.isPending,
                      onConfirm: (close) => release.mutate(original.uid, toastHandlers(close)),
                    }
                  : undefined
              }
            >
              {canEdit && (
                <RowActionsItem icon={Pencil} to={`/keywords/${original.uid}/show`}>
                  Edit
                </RowActionsItem>
              )}
            </RowActions>
          )}
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Sending"
        title="Keywords"
        actions={
          <div className="flex flex-wrap gap-2">
            {can('buy_keywords') && (
              <Button asChild variant="outline">
                <Link to="/keywords/buy">
                  <ShoppingCart />
                  Buy a keyword
                </Link>
              </Button>
            )}
            {can('create_keywords') && (
              <Button asChild>
                <Link to="/keywords/create">
                  <Plus />
                  New keyword
                </Link>
              </Button>
            )}
          </div>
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
        emptyTitle={list.filtered ? 'No keyword matches these filters.' : 'You have no keyword yet.'}
        emptyAction={
          list.filtered ? (
            <Button variant="outline" size="sm" onClick={list.clearFilters}>
              Clear filters
            </Button>
          ) : undefined
        }
        getRowId={getId}
        itemNoun="keywords"
        toolbar={
          selected.length > 0 ? (
            <BulkBar count={selected.length} noun="keywords" onClear={clear}>
              <ConfirmButton
                title={`Release ${plural(selected.length, 'keyword')}?`}
                description="Messages with these keywords will no longer reach you."
                confirmLabel="Release"
                pending={batch.isPending}
                onConfirm={(close) => batch.mutate(selected, toastHandlers(() => (clear(), close())))}
              >
                <Undo2 />
                Release
              </ConfirmButton>
            </BulkBar>
          ) : (
            <ListToolbar list={list} placeholder="Search keywords" filters={[{ key: 'status', label: 'Status', allLabel: 'Any status', options: STATUS_FILTER }]} />
          )
        }
      />
    </>
  )
}
