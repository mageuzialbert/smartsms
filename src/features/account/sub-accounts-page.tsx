import { Pencil, Plus, Power, PowerOff, Trash2 } from 'lucide-react'
import { Link } from 'react-router'
import type { ColumnDef } from '@tanstack/react-table'

import { ConfirmButton } from '@/components/confirm-button'
import { DataTable } from '@/components/data-table'
import { ListToolbar } from '@/components/list-toolbar'
import { PageHeader } from '@/components/page-header'
import { RowActions, RowActionsItem } from '@/components/row-actions'
import { BulkBar, selectColumn } from '@/components/selection'
import { SwitchLabel } from '@/components/status-pill'
import { CELL_MUTED, CellStack } from '@/components/table-cells'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { useListSelection, useListState } from '@/hooks/use-list-state'
import { formatDate, formatDateTime, plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useApiAction, useApiList } from '@/lib/resource'

export interface SubAccountRow {
  uid: string
  first_name: string
  last_name: string | null
  name: string
  email: string
  status: boolean
  /** Has not set a password yet (signs in from the invitation email). */
  invited: boolean
  created_at: string | null
  last_access_at: string | null
}

const getId = (row: SubAccountRow) => row.uid
const STATUS_FILTER = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Disabled' },
]

type Batch = { action: 'enable' | 'disable' | 'destroy'; ids: string[] }

/** /sub-accounts: team members who use this account with the permissions given to them (Blade: customer/SubAccounts/index). */
export function SubAccountsPage() {
  const list = useListState({ defaultSort: '-created_at', filterKeys: ['status'] })
  const query = useApiList<SubAccountRow>('/sub-accounts', list.params)
  const rows = query.data?.data
  const { selected, setSelected, clear } = useListSelection(list.params, rows, getId)
  const batch = useApiAction((input: Batch) => ['post', '/sub-accounts/batch', input])
  const remove = useApiAction((uid: string) => ['delete', `/sub-accounts/${uid}`])

  const columns: ColumnDef<SubAccountRow>[] = [
    selectColumn({ rows: rows ?? [], getId, getLabel: (row) => row.name, selected, onChange: setSelected, noun: 'sub-accounts' }),
    {
      id: 'name',
      header: 'Name',
      enableSorting: true,
      cell: ({ row: { original } }) => (
        <Link to={`/sub-accounts/${original.uid}/show`} className="block hover:underline">
          <CellStack primary={original.name} secondary={original.email} />
        </Link>
      ),
    },
    {
      id: 'last_access_at',
      header: 'Last signed in',
      cell: ({ row: { original } }) => (
        <span className={CELL_MUTED}>{original.invited && !original.last_access_at ? 'Invitation sent' : formatDateTime(original.last_access_at)}</span>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      enableSorting: true,
      cell: ({ row: { original } }) => (
        <span className="flex items-center gap-2">
          <Switch
            checked={original.status}
            disabled={batch.isPending}
            aria-label={`${original.name} can sign in`}
            onCheckedChange={(on) => batch.mutate({ action: on ? 'enable' : 'disable', ids: [original.uid] }, toastHandlers())}
          />
          <SwitchLabel on={original.status}>{original.status ? 'Active' : 'Disabled'}</SwitchLabel>
        </span>
      ),
    },
    {
      id: 'created_at',
      header: 'Added',
      enableSorting: true,
      cell: ({ row: { original } }) => <span className={CELL_MUTED}>{formatDate(original.created_at)}</span>,
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      meta: { className: 'w-0', hideable: false },
      cell: ({ row: { original } }) => (
        <RowActions
          label={`Actions for ${original.name}`}
          deleteAction={{
            title: `Delete ${original.name}?`,
            description: 'They can no longer sign in. Messages they sent stay in your reports.',
            pending: remove.isPending,
            onConfirm: (close) => remove.mutate(original.uid, toastHandlers(close)),
          }}
        >
          <RowActionsItem icon={Pencil} to={`/sub-accounts/${original.uid}/show`}>
            Edit
          </RowActionsItem>
        </RowActions>
      ),
    },
  ]

  const run = (action: Batch['action']) => (close?: () => void) =>
    batch.mutate({ action, ids: selected }, toastHandlers(() => (clear(), close?.())))

  return (
    <>
      <PageHeader
        eyebrow="Account"
        title="Sub-accounts"
        actions={
          <Button asChild>
            <Link to="/sub-accounts/create">
              <Plus />
              New sub-account
            </Link>
          </Button>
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
        emptyTitle={list.filtered ? 'No sub-account matches these filters.' : 'You have no sub-account yet.'}
        emptyAction={
          list.filtered ? (
            <Button variant="outline" size="sm" onClick={list.clearFilters}>
              Clear filters
            </Button>
          ) : (
            <Button asChild size="sm">
              <Link to="/sub-accounts/create">New sub-account</Link>
            </Button>
          )
        }
        getRowId={getId}
        itemNoun="sub-accounts"
        toolbar={
          selected.length > 0 ? (
            <BulkBar count={selected.length} noun="sub-accounts" onClear={clear}>
              <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => run('enable')()}>
                <Power />
                Enable
              </Button>
              <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => run('disable')()}>
                <PowerOff />
                Disable
              </Button>
              <ConfirmButton
                title={`Delete ${plural(selected.length, 'sub-account')}?`}
                description="They can no longer sign in. This cannot be undone."
                pending={batch.isPending}
                onConfirm={run('destroy')}
              >
                <Trash2 />
                Delete
              </ConfirmButton>
            </BulkBar>
          ) : (
            <ListToolbar list={list} placeholder="Search by name or email" filters={[{ key: 'status', label: 'Status', allLabel: 'Any status', options: STATUS_FILTER }]} />
          )
        }
      />
    </>
  )
}
