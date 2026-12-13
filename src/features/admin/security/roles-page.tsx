import { Pencil, Plus, Power, PowerOff, Trash2 } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import type { ColumnDef } from '@tanstack/react-table'

import { ConfirmButton } from '@/components/confirm-button'
import { DataTable } from '@/components/data-table'
import { ExportButton } from '@/components/export-button'
import { ListToolbar } from '@/components/list-toolbar'
import { PageHeader } from '@/components/page-header'
import { RowActions, RowActionsItem } from '@/components/row-actions'
import { BulkBar, selectColumn } from '@/components/selection'
import { SwitchLabel } from '@/components/status-pill'
import { CELL_MUTED, CellStack } from '@/components/table-cells'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { useListSelection, useListState } from '@/hooks/use-list-state'
import { formatDate, plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useCan } from '@/lib/permissions'
import { useApiAction, useApiList } from '@/lib/resource'

import type { RoleRow } from './api'

const getId = (row: RoleRow) => row.uid
type Batch = { action: 'enable' | 'disable' | 'destroy'; ids: string[] }
const STATUS_FILTER = {
  key: 'status',
  label: 'Status',
  allLabel: 'Any status',
  options: [
    { value: 'active', label: 'Active' },
    { value: 'inactive', label: 'Disabled' },
  ],
}

/** /admin/roles (Blade: admin/AdminRoles/index): what each kind of administrator may do. */
export function RolesPage() {
  const can = useCan()
  const navigate = useNavigate()
  const list = useListState({ defaultSort: 'name', filterKeys: ['status'] })
  const query = useApiList<RoleRow>('/admin/roles', list.params)
  const rows = query.data?.data
  const { selected, setSelected, clear } = useListSelection(list.params, rows, getId)
  const batch = useApiAction((input: Batch) => ['post', '/admin/roles/batch', input], ['admin'])
  const remove = useApiAction((uid: string) => ['delete', `/admin/roles/${uid}`], ['admin'])
  const canEdit = can('edit roles')
  const canDelete = can('delete roles')

  const columns: ColumnDef<RoleRow>[] = [
    ...(canEdit || canDelete
      ? [selectColumn({ rows: (rows ?? []).filter((row) => row.can_manage), getId, getLabel: (row) => row.name, selected, onChange: setSelected, noun: 'roles' })]
      : []),
    {
      id: 'name',
      header: 'Role',
      enableSorting: true,
      cell: ({ row: { original } }) => (
        <Link to={`/admin/roles/${original.uid}/show`} className="hover:underline">
          <CellStack primary={<span className="capitalize">{original.name}</span>} secondary={plural(original.permissions_count, 'permission')} />
        </Link>
      ),
    },
    {
      id: 'admins',
      header: 'Administrators',
      enableSorting: true,
      meta: { className: 'text-right' },
      cell: ({ row: { original } }) => <span className="text-body text-ink tabular-nums">{original.admins}</span>,
    },
    {
      id: 'status',
      header: 'Status',
      enableSorting: true,
      cell: ({ row: { original } }) => (
        <span className="flex items-center gap-2">
          {canEdit && original.can_manage && (
            <Switch
              checked={original.status}
              disabled={batch.isPending}
              aria-label={`${original.name} is active`}
              onCheckedChange={(on) => batch.mutate({ action: on ? 'enable' : 'disable', ids: [original.uid] }, toastHandlers())}
            />
          )}
          <SwitchLabel on={original.status}>{original.status ? 'Active' : 'Disabled'}</SwitchLabel>
        </span>
      ),
    },
    { id: 'created_at', header: 'Created', enableSorting: true, cell: ({ row: { original } }) => <span className={CELL_MUTED}>{formatDate(original.created_at)}</span> },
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
                  title: `Delete the ${original.name} role?`,
                  description: 'Its permissions are deleted with it.',
                  pending: remove.isPending,
                  disabledReason: !original.can_manage ? 'Has permissions you lack' : original.admins > 0 ? 'Administrators hold it' : undefined,
                  onConfirm: (close) => remove.mutate(original.uid, toastHandlers(close)),
                }
              : undefined
          }
        >
          <RowActionsItem icon={Pencil} to={`/admin/roles/${original.uid}/show`}>
            {canEdit && original.can_manage ? 'Edit' : 'View'}
          </RowActionsItem>
        </RowActions>
      ),
    },
  ]

  const run = (action: Batch['action']) => (close?: () => void) => batch.mutate({ action, ids: selected }, toastHandlers(() => (clear(), close?.())))

  return (
    <>
      <PageHeader
        eyebrow="Administrators"
        title="Admin roles"
        description="A role is a set of permissions. Administrators get the permissions of all their active roles at their next sign-in."
        actions={
          <>
            <ExportButton path="/admin/roles/export" fileName="admin-roles.xlsx" />
            {can('create roles') && (
              <Button asChild>
                <Link to="/admin/roles/create">
                  <Plus />
                  New role
                </Link>
              </Button>
            )}
          </>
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
        onRowClick={(row) => navigate(`/admin/roles/${row.uid}/show`)}
        {...list.table}
        emptyTitle={list.filtered ? 'No role matches these filters.' : 'No role yet.'}
        getRowId={getId}
        itemNoun="roles"
        toolbar={
          selected.length > 0 ? (
            <BulkBar count={selected.length} noun="roles" onClear={clear}>
              {canEdit && (
                <>
                  <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => run('enable')()}>
                    <Power />
                    Enable
                  </Button>
                  <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => run('disable')()}>
                    <PowerOff />
                    Disable
                  </Button>
                </>
              )}
              {canDelete && (
                <ConfirmButton
                  title={`Delete ${plural(selected.length, 'role')}?`}
                  description="Roles that administrators hold are skipped."
                  pending={batch.isPending}
                  onConfirm={run('destroy')}
                >
                  <Trash2 />
                  Delete
                </ConfirmButton>
              )}
            </BulkBar>
          ) : (
            <ListToolbar list={list} placeholder="Search roles" filters={[STATUS_FILTER]} />
          )
        }
      />
    </>
  )
}
