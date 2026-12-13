import { useCallback, useMemo, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import type { ColumnDef } from '@tanstack/react-table'

import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog'
import { DataTable } from '@/components/data-table'
import { SearchInput } from '@/components/filter-select'
import { PageHeader } from '@/components/page-header'
import { RowActions } from '@/components/row-actions'
import { BulkBar, selectColumn, useRowSelection } from '@/components/selection'
import { CELL_MUTED, CELL_PRIMARY } from '@/components/table-cells'
import { TableToolbar } from '@/components/table-toolbar'
import { Button } from '@/components/ui/button'
import { useDebouncedSearch, useUrlFilters } from '@/hooks/use-url-filters'
import { errorMessage } from '@/lib/api'
import { formatDateTime, plural } from '@/lib/format'
import { useCan } from '@/lib/permissions'
import { sortParamToState, sortStateToParam } from '@/lib/sorting'

import { useBlacklist, useBlacklistBatch, useRemoveFromBlacklist, type BlacklistRow } from './api'

/** /blacklists: numbers that never receive messages (Blade: customer/Blacklists/index). */
export function BlacklistPage() {
  const can = useCan()
  const filters = useUrlFilters()
  const search = filters.get('search') ?? ''
  const sort = filters.get('sort') ?? '-created_at'
  const params = { page: filters.page, search, sort }
  const list = useBlacklist(params)
  const rows = useMemo(() => list.data?.data ?? [], [list.data])

  const commitSearch = useCallback((value: string) => filters.set({ search: value }), [filters])
  const [searchText, setSearchText] = useDebouncedSearch(search, commitSearch)

  const visibleIds = useMemo(() => rows.map((row) => row.uid), [rows])
  const { selected, setSelected, clear } = useRowSelection(JSON.stringify(params), visibleIds)
  const remove = useRemoveFromBlacklist()
  const batch = useBlacklistBatch()
  const [confirmBulk, setConfirmBulk] = useState(false)

  const canCreate = can('create_blacklist')
  const canDelete = can('delete_blacklist')

  const columns: ColumnDef<BlacklistRow>[] = [
    ...(canDelete
      ? [
          selectColumn<BlacklistRow>({
            rows,
            getId: (row) => row.uid,
            getLabel: (row) => row.number,
            selected,
            onChange: setSelected,
            noun: 'numbers',
          }),
        ]
      : []),
    {
      id: 'number',
      header: 'Number',
      enableSorting: true,
      cell: ({ row: { original } }) => <span className={`${CELL_PRIMARY} font-mono`}>{original.number}</span>,
    },
    {
      id: 'reason',
      meta: { wide: true },
      header: 'Reason',
      enableSorting: true,
      cell: ({ row: { original } }) => <span className="text-body text-ink">{original.reason || <span className="text-ink-soft">—</span>}</span>,
    },
    {
      id: 'created_at',
      header: 'Added',
      enableSorting: true,
      cell: ({ row: { original } }) => <span className={CELL_MUTED}>{formatDateTime(original.created_at)}</span>,
    },
    ...(canDelete
      ? [
          {
            id: 'actions',
            header: () => <span className="sr-only">Actions</span>,
            meta: { className: 'w-0', hideable: false },
            cell: ({ row: { original } }) => (
              <RowActions
                label={`Actions for ${original.number}`}
                deleteAction={{
                  label: 'Remove from blacklist',
                  title: `Remove ${original.number} from the blacklist?`,
                  description: 'It can receive your messages again, and it is subscribed again in your groups.',
                  pending: remove.isPending,
                  onConfirm: (close) =>
                    remove.mutate(original.uid, {
                      onSuccess: (result) => {
                        toast.success(result.message)
                        close()
                      },
                      onError: (error) => toast.error(errorMessage(error)),
                    }),
                }}
              />
            ),
          } satisfies ColumnDef<BlacklistRow>,
        ]
      : []),
  ]

  const toolbar =
    selected.length > 0 ? (
      <BulkBar count={selected.length} noun="numbers" onClear={clear}>
        <ConfirmDeleteDialog
          open={confirmBulk}
          onOpenChange={setConfirmBulk}
          title={`Remove ${plural(selected.length, 'number')} from the blacklist?`}
          description="They can receive your messages again, and they are subscribed again in your groups."
          pending={batch.isPending}
          onConfirm={(close) =>
            batch.mutate(selected, {
              onSuccess: (result) => {
                toast.success(result.message)
                clear()
                close()
              },
              onError: (error) => toast.error(errorMessage(error)),
            })
          }
          trigger={
            <Button size="sm" variant="outline" className="text-destructive hover:text-destructive">
              <Trash2 />
              Remove
            </Button>
          }
        />
      </BulkBar>
    ) : (
      <TableToolbar search={<SearchInput value={searchText} onChange={setSearchText} placeholder="Search number or reason" className="sm:w-full" />} />
    )

  return (
    <>
      <PageHeader
        eyebrow="Audience"
        title="Blacklist"
        actions={
          canCreate && (
            <Button asChild>
              <Link to="/blacklists/create">
                <Plus />
                Add numbers
              </Link>
            </Button>
          )
        }
      />
      <DataTable
        columns={columns}
        rows={list.data?.data}
        meta={list.data?.meta}
        isLoading={list.isLoading}
        isFetching={list.isFetching}
        error={list.error}
        onRetry={() => list.refetch()}
        onPageChange={(page) => filters.set({ page })}
        sorting={sortParamToState(sort, '-created_at')}
        onSortingChange={(next) => filters.set({ sort: sortStateToParam(next) })}
        emptyTitle={search ? 'No number matches this search.' : 'No number is blacklisted.'}
        emptyAction={
          search ? (
            <Button variant="outline" size="sm" onClick={() => filters.set({ search: null })}>
              Clear search
            </Button>
          ) : undefined
        }
        getRowId={(row) => row.uid}
        toolbar={toolbar}
        itemNoun="numbers"
      />
    </>
  )
}
