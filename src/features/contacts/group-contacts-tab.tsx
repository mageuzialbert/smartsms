import { useCallback, useMemo, useState } from 'react'
import { BellOff, BellRing, Copy, Download, FolderInput, Pencil, Plus, Trash2 } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import type { ColumnDef } from '@tanstack/react-table'

import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog'
import { DataTable } from '@/components/data-table'
import { FilterSelect, SearchInput } from '@/components/filter-select'
import { RowActions, RowActionsItem } from '@/components/row-actions'
import { BulkBar, selectColumn, useRowSelection } from '@/components/selection'
import { StatusPill } from '@/components/status-pill'
import { CELL_MUTED, CellStack } from '@/components/table-cells'
import { TableToolbar } from '@/components/table-toolbar'
import { TOOLBAR_BUTTON } from '@/components/toolbar-button'
import { Button } from '@/components/ui/button'
import { useDebouncedSearch, useUrlFilters } from '@/hooks/use-url-filters'
import { errorMessage } from '@/lib/api'
import { formatDate, plural } from '@/lib/format'
import { useCan } from '@/lib/permissions'
import { sortParamToState, sortStateToParam } from '@/lib/sorting'

import { contactName, useContactBatch, useContacts, useDeleteContact, type ContactBatchAction, type ContactRow, type GroupDetail } from './api'
import { ExportContactsDialog, TransferContactsDialog } from './dialogs'
import { editContactPath } from './helpers'

const STATUS_OPTIONS = [
  { value: 'subscribe', label: 'Subscribed' },
  { value: 'unsubscribe', label: 'Unsubscribed' },
]

/** Fields every group has; the others get their own columns. */
const NAME_TAGS = new Set(['PHONE', 'FIRST_NAME', 'LAST_NAME'])

/** The Contacts tab: the group's contacts with search, status filter and bulk actions. */
export function GroupContactsTab({ group }: { group: GroupDetail }) {
  const can = useCan()
  const navigate = useNavigate()
  const filters = useUrlFilters()
  const search = filters.get('search') ?? ''
  const status = filters.get('status')
  const sort = filters.get('sort') ?? '-updated_at'
  const params = { page: filters.page, search, sort, status }
  const contacts = useContacts(group.uid, params)
  const rows = useMemo(() => contacts.data?.data ?? [], [contacts.data])

  const commitSearch = useCallback((value: string) => filters.set({ search: value }), [filters])
  const [searchText, setSearchText] = useDebouncedSearch(search, commitSearch)

  const visibleIds = useMemo(() => rows.map((row) => row.uid), [rows])
  const { selected, setSelected, clear } = useRowSelection(`${group.uid}:${JSON.stringify(params)}`, visibleIds)

  const batch = useContactBatch(group.uid)
  const remove = useDeleteContact(group.uid)
  const [transfer, setTransfer] = useState<'copy' | 'move' | null>(null)
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false)
  const [exporting, setExporting] = useState(false)

  const canUpdate = can('update_contact')
  const canDelete = can('delete_contact')
  const canCreate = can('create_contact')
  const extraFields = group.fields.filter((field) => field.visible && !NAME_TAGS.has(field.tag)).slice(0, 3)

  const runBatch = (action: ContactBatchAction, ids: string[], after?: () => void) =>
    batch.mutate(
      { action, ids },
      {
        onSuccess: (result) => {
          toast.success(result.skipped ? `${result.message} ${plural(result.skipped, 'blacklisted number')} skipped.` : result.message)
          clear()
          after?.()
        },
        onError: (error) => toast.error(errorMessage(error)),
      },
    )

  const columns: ColumnDef<ContactRow>[] = [
    ...(canUpdate || canDelete
      ? [
          selectColumn<ContactRow>({
            rows,
            getId: (row) => row.uid,
            getLabel: contactName,
            selected,
            onChange: setSelected,
            noun: 'contacts',
          }),
        ]
      : []),
    {
      id: 'phone',
      header: 'Contact',
      enableSorting: true,
      cell: ({ row: { original } }) => {
        const name = contactName(original)
        const primary = canUpdate ? (
          <Link to={editContactPath(group.uid, original.uid)} className="hover:text-brand-700 hover:underline">
            {name}
          </Link>
        ) : (
          name
        )
        return <CellStack primary={primary} secondary={name !== original.phone ? original.phone : undefined} />
      },
    },
    ...extraFields.map<ColumnDef<ContactRow>>((field) => ({
      id: `field:${field.tag}`,
      header: field.label,
      enableSorting: false,
      meta: { label: field.label },
      cell: ({ row: { original } }) => <span className="text-body text-ink">{original.values[field.tag] || '—'}</span>,
    })),
    {
      id: 'status',
      header: 'Status',
      enableSorting: true,
      cell: ({ row: { original } }) =>
        original.status === 'subscribe' ? <StatusPill tone="success">Subscribed</StatusPill> : <StatusPill tone="neutral">Unsubscribed</StatusPill>,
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
      cell: ({ row: { original } }) => {
        const name = contactName(original)
        return (
          <RowActions
            label={`Actions for ${name}`}
            busy={batch.isPending && batch.variables?.ids.length === 1 && batch.variables.ids[0] === original.uid}
            deleteAction={
              canDelete
                ? {
                    title: `Delete ${name}?`,
                    description: `${original.phone} is removed from ${group.name}. This cannot be undone.`,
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
            {canUpdate && (
              <>
                <RowActionsItem icon={Pencil} to={editContactPath(group.uid, original.uid)}>
                  Edit
                </RowActionsItem>
                {original.status === 'subscribe' ? (
                  <RowActionsItem icon={BellOff} onSelect={() => runBatch('unsubscribe', [original.uid])}>
                    Unsubscribe
                  </RowActionsItem>
                ) : (
                  <RowActionsItem icon={BellRing} onSelect={() => runBatch('subscribe', [original.uid])}>
                    Subscribe
                  </RowActionsItem>
                )}
              </>
            )}
          </RowActions>
        )
      },
    },
  ]

  const statusLabel = STATUS_OPTIONS.find((option) => option.value === status)?.label
  const filtered = Boolean(search || status)

  const toolbar =
    selected.length > 0 ? (
      <BulkBar count={selected.length} noun="contacts" onClear={clear}>
        {canUpdate && (
          <>
            <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => runBatch('subscribe', selected)}>
              <BellRing />
              Subscribe
            </Button>
            <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => runBatch('unsubscribe', selected)}>
              <BellOff />
              Unsubscribe
            </Button>
            <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => setTransfer('copy')}>
              <Copy />
              Copy to…
            </Button>
            <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => setTransfer('move')}>
              <FolderInput />
              Move to…
            </Button>
          </>
        )}
        {canDelete && (
          <ConfirmDeleteDialog
            open={confirmBulkDelete}
            onOpenChange={setConfirmBulkDelete}
            title={`Delete ${plural(selected.length, 'contact')}?`}
            description={`They are removed from ${group.name}. This cannot be undone.`}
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
        search={<SearchInput value={searchText} onChange={setSearchText} placeholder="Search phone or any field" className="sm:w-full" />}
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
        actions={
          <button type="button" className={TOOLBAR_BUTTON} onClick={() => setExporting(true)}>
            <Download className="size-[15px]" />
            Export
          </button>
        }
      />
    )

  return (
    <>
      <DataTable
        columns={columns}
        rows={contacts.data?.data}
        meta={contacts.data?.meta}
        isLoading={contacts.isLoading}
        isFetching={contacts.isFetching}
        error={contacts.error}
        onRetry={() => contacts.refetch()}
        onPageChange={(page) => filters.set({ page })}
        sorting={sortParamToState(sort, '-updated_at')}
        onSortingChange={(next) => filters.set({ sort: sortStateToParam(next) })}
        emptyTitle={filtered ? 'No contact matches these filters.' : 'This group has no contacts yet.'}
        emptyAction={
          filtered ? (
            <Button variant="outline" size="sm" onClick={() => filters.set({ search: null, status: null })}>
              Clear filters
            </Button>
          ) : canCreate ? (
            <>
              <Button asChild size="sm">
                <Link to={`/contacts/${group.uid}/create`}>
                  <Plus />
                  Add contact
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link to={`/contacts/${group.uid}/import`}>Import contacts</Link>
              </Button>
            </>
          ) : undefined
        }
        getRowId={(row) => row.uid}
        toolbar={toolbar}
        onRowClick={canUpdate ? (row) => navigate(editContactPath(group.uid, row.uid)) : undefined}
        itemNoun="contacts"
        columnsKey={`contacts:${group.uid}`}
      />

      <TransferContactsDialog group={group} action={transfer} ids={selected} onOpenChange={(open) => !open && setTransfer(null)} onDone={clear} />
      {exporting && <ExportContactsDialog group={group} open={exporting} onOpenChange={setExporting} />}
    </>
  )
}
