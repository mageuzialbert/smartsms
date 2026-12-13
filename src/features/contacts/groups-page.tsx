import { useCallback, useMemo, useState } from 'react'
import { Copy, Download, FolderOpen, Loader2, Plus, Power, PowerOff, Trash2, Upload, UserPlus } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import type { ColumnDef } from '@tanstack/react-table'

import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog'
import { DataTable } from '@/components/data-table'
import { FilterSelect, SearchInput } from '@/components/filter-select'
import { PageHeader } from '@/components/page-header'
import { RowActions, RowActionsItem, RowActionsSeparator } from '@/components/row-actions'
import { BulkBar, selectColumn, useRowSelection } from '@/components/selection'
import { CELL_MUTED } from '@/components/table-cells'
import { TableToolbar } from '@/components/table-toolbar'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { useDebouncedSearch, useUrlFilters } from '@/hooks/use-url-filters'
import { errorMessage } from '@/lib/api'
import { downloadFile } from '@/lib/download'
import { formatDate, formatNumber, plural } from '@/lib/format'
import { useCan } from '@/lib/permissions'
import { sortParamToState, sortStateToParam } from '@/lib/sorting'

import { useDeleteGroup, useGroupBatch, useGroups, type GroupBatchAction, type GroupRow } from './api'
import { CopyGroupDialog } from './dialogs'

const STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
]

/** /contacts: the customer's contact groups (Blade: customer/Contacts/index). */
export function GroupsPage() {
  const can = useCan()
  const navigate = useNavigate()
  const filters = useUrlFilters()
  const search = filters.get('search') ?? ''
  const status = filters.get('status')
  const sort = filters.get('sort') ?? '-created_at'
  const params = { page: filters.page, search, sort, status }
  const groups = useGroups(params)
  const rows = useMemo(() => groups.data?.data ?? [], [groups.data])

  const commitSearch = useCallback((value: string) => filters.set({ search: value }), [filters])
  const [searchText, setSearchText] = useDebouncedSearch(search, commitSearch)

  const viewKey = JSON.stringify(params)
  const visibleIds = useMemo(() => rows.map((row) => row.uid), [rows])
  const { selected, setSelected, clear } = useRowSelection(viewKey, visibleIds)

  const batch = useGroupBatch()
  const remove = useDeleteGroup()
  const [copying, setCopying] = useState<GroupRow | null>(null)
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [toggling, setToggling] = useState<string | null>(null)

  const canCreate = can('create_contact_group')
  const canUpdate = can('update_contact_group')
  const canDelete = can('delete_contact_group')
  const canAddContact = can('create_contact')

  const runBatch = (action: GroupBatchAction, ids: string[], after?: () => void) =>
    batch.mutate(
      { action, ids },
      {
        onSuccess: (result) => {
          toast.success(result.message)
          clear()
          after?.()
        },
        onError: (error) => toast.error(errorMessage(error)),
        onSettled: () => setToggling(null),
      },
    )

  const exportAll = async () => {
    setExporting(true)
    try {
      await downloadFile('/contact-groups/export', undefined, 'contact-groups.xlsx')
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setExporting(false)
    }
  }

  const columns: ColumnDef<GroupRow>[] = [
    ...(canUpdate || canDelete
      ? [
          selectColumn<GroupRow>({
            rows,
            getId: (row) => row.uid,
            getLabel: (row) => row.name,
            selected,
            onChange: setSelected,
            noun: 'groups',
          }),
        ]
      : []),
    {
      id: 'name',
      header: 'Group',
      enableSorting: true,
      cell: ({ row: { original } }) => (
        <div className="min-w-0">
          <Link
            to={`/contacts/${original.uid}/show`}
            className="block truncate text-body font-bold text-ink hover:text-brand-700 hover:underline"
          >
            {original.name}
          </Link>
          <div className={`mt-0.5 truncate ${CELL_MUTED}`}>Added {formatDate(original.created_at)}</div>
        </div>
      ),
    },
    {
      id: 'total',
      header: 'Contacts',
      meta: { numeric: true },
      cell: ({ row: { original } }) => <span className="text-body font-semibold text-ink">{formatNumber(original.total)}</span>,
    },
    {
      id: 'subscribed',
      header: 'Subscribed',
      meta: { numeric: true },
      cell: ({ row: { original } }) => <span className="text-body text-success">{formatNumber(original.subscribed)}</span>,
    },
    {
      id: 'unsubscribed',
      header: 'Unsubscribed',
      meta: { numeric: true },
      cell: ({ row: { original } }) => <span className="text-body text-ink-muted">{formatNumber(original.unsubscribed)}</span>,
    },
    {
      id: 'status',
      header: 'Active',
      enableSorting: true,
      meta: { label: 'Active' },
      cell: ({ row: { original } }) => (
        <div className="flex items-center gap-2" data-row-click-ignore>
          <Switch
            checked={original.status}
            disabled={!canUpdate || toggling === original.uid}
            aria-label={`${original.status ? 'Deactivate' : 'Activate'} ${original.name}`}
            onCheckedChange={(checked) => {
              setToggling(original.uid)
              runBatch(checked ? 'enable' : 'disable', [original.uid])
            }}
          />
          {toggling === original.uid && <Loader2 className="size-3.5 animate-spin text-ink-soft" aria-hidden />}
        </div>
      ),
    },
    {
      id: 'updated_at',
      header: 'Updated',
      enableSorting: true,
      cell: ({ row: { original } }) => <span className={CELL_MUTED}>{formatDate(original.updated_at)}</span>,
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      meta: { className: 'w-0', hideable: false },
      cell: ({ row: { original } }) => (
        <RowActions
          label={`Actions for ${original.name}`}
          deleteAction={
            canDelete
              ? {
                  title: `Delete ${original.name}?`,
                  description: `Its ${plural(original.total, 'contact')}, fields and keywords are deleted too. This cannot be undone.`,
                  pending: remove.isPending,
                  onConfirm: (close) =>
                    remove.mutate(original.uid, {
                      onSuccess: (result) => {
                        toast.success(result.message)
                        close()
                      },
                      onError: (error) => toast.error(errorMessage(error)),
                    }),
                }
              : undefined
          }
        >
          <RowActionsItem icon={FolderOpen} to={`/contacts/${original.uid}/show`}>
            Open
          </RowActionsItem>
          {canAddContact && (
            <>
              <RowActionsItem icon={UserPlus} to={`/contacts/${original.uid}/create`}>
                Add contact
              </RowActionsItem>
              <RowActionsItem icon={Upload} to={`/contacts/${original.uid}/import`}>
                Import contacts
              </RowActionsItem>
            </>
          )}
          {canCreate && (
            <>
              <RowActionsSeparator />
              <RowActionsItem icon={Copy} onSelect={() => setCopying(original)}>
                Copy group
              </RowActionsItem>
            </>
          )}
        </RowActions>
      ),
    },
  ]

  const statusLabel = STATUS_OPTIONS.find((option) => option.value === status)?.label
  const filtered = Boolean(search || status)

  const toolbar =
    selected.length > 0 ? (
      <BulkBar count={selected.length} noun="groups" onClear={clear}>
        {canUpdate && (
          <>
            <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => runBatch('enable', selected)}>
              <Power />
              Activate
            </Button>
            <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => runBatch('disable', selected)}>
              <PowerOff />
              Deactivate
            </Button>
          </>
        )}
        {canDelete && (
          <ConfirmDeleteDialog
            open={confirmBulkDelete}
            onOpenChange={setConfirmBulkDelete}
            title={`Delete ${plural(selected.length, 'group')}?`}
            description="Their contacts, fields and keywords are deleted too. This cannot be undone."
            pending={batch.isPending}
            onConfirm={(close) => runBatch('destroy', selected, close)}
            trigger={
              <Button size="sm" variant="outline" className="text-destructive hover:text-destructive">
                <Trash2 />
                Delete
              </Button>
            }
          />
        )}
      </BulkBar>
    ) : (
      <TableToolbar
        search={<SearchInput value={searchText} onChange={setSearchText} placeholder="Search groups" className="sm:w-full" />}
        inline
        filters={
          <FilterSelect
            label="Status"
            allLabel="Any status"
            value={status}
            options={STATUS_OPTIONS}
            onChange={(value) => filters.set({ status: value })}
          />
        }
        chips={statusLabel ? [{ key: 'status', label: statusLabel, onRemove: () => filters.set({ status: null }) }] : []}
        onClearFilters={() => filters.set({ status: null, search: null })}
      />
    )

  return (
    <>
      <PageHeader
        eyebrow="Audience"
        title="Contacts"
        actions={
          <>
            <Button variant="outline" onClick={exportAll} disabled={exporting}>
              {exporting ? <Loader2 className="animate-spin" /> : <Download />}
              Export
            </Button>
            {canCreate && (
              <Button asChild>
                <Link to="/contacts/create">
                  <Plus />
                  New group
                </Link>
              </Button>
            )}
          </>
        }
      />

      <DataTable
        columns={columns}
        rows={groups.data?.data}
        meta={groups.data?.meta}
        isLoading={groups.isLoading}
        isFetching={groups.isFetching}
        error={groups.error}
        onRetry={() => groups.refetch()}
        onPageChange={(page) => filters.set({ page })}
        sorting={sortParamToState(sort, '-created_at')}
        onSortingChange={(next) => filters.set({ sort: sortStateToParam(next) })}
        emptyTitle={filtered ? 'No group matches these filters.' : 'No contact groups yet.'}
        emptyAction={
          filtered ? (
            <Button variant="outline" size="sm" onClick={() => filters.set({ search: null, status: null })}>
              Clear filters
            </Button>
          ) : canCreate ? (
            <Button asChild size="sm">
              <Link to="/contacts/create">
                <Plus />
                New group
              </Link>
            </Button>
          ) : undefined
        }
        getRowId={(row) => row.uid}
        toolbar={toolbar}
        onRowClick={(row) => navigate(`/contacts/${row.uid}/show`)}
        itemNoun="groups"
      />

      <CopyGroupDialog group={copying} open={copying !== null} onOpenChange={(open) => !open && setCopying(null)} />
    </>
  )
}
