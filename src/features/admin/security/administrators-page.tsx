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
import { StatusPill, SwitchLabel } from '@/components/status-pill'
import { CELL_MUTED, CellStack } from '@/components/table-cells'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { classicUrl, useSession } from '@/features/auth/session'
import { useListSelection, useListState } from '@/hooks/use-list-state'
import { formatDate, formatDateTime, plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useCan } from '@/lib/permissions'
import { useApiAction, useApiGet, useApiList } from '@/lib/resource'

import { initials } from '../api'
import type { AdministratorOptions, AdministratorRow } from './api'

const getId = (row: AdministratorRow) => row.uid
type Batch = { action: 'enable' | 'disable' | 'destroy'; ids: string[] }

/** /admin/administrators (Blade: admin/Administrator/index): everyone who can sign in to the admin portal, apart from the owner account. */
export function AdministratorsPage() {
  const session = useSession()
  const can = useCan()
  const navigate = useNavigate()
  const list = useListState({ defaultSort: 'name', filterKeys: ['status', 'role'] })
  const query = useApiList<AdministratorRow>('/admin/administrators', list.params)
  const options = useApiGet<AdministratorOptions>('/admin/administrators/options', undefined, { staleTime: 60_000 })
  const rows = query.data?.data
  const { selected, setSelected, clear } = useListSelection(list.params, rows, getId)
  const batch = useApiAction((input: Batch) => ['post', '/admin/administrators/batch', input], ['admin'])
  const remove = useApiAction((uid: string) => ['delete', `/admin/administrators/${uid}`], ['admin'])
  const canEdit = can('edit administrator')
  const canDelete = can('delete administrator')

  const columns: ColumnDef<AdministratorRow>[] = [
    ...(canEdit || canDelete
      ? [selectColumn({ rows: (rows ?? []).filter((row) => row.can_manage), getId, getLabel: (row) => row.name, selected, onChange: setSelected, noun: 'administrators' })]
      : []),
    {
      id: 'name',
      header: 'Administrator',
      enableSorting: true,
      cell: ({ row: { original } }) => (
        <Link to={`/admin/administrators/${original.uid}/show`} className="flex min-w-0 items-center gap-3 hover:underline">
          <Avatar className="size-8">
            {original.image_url && <AvatarImage src={classicUrl(session, original.image_url)} alt="" />}
            <AvatarFallback className="text-meta font-semibold">{initials(original.name)}</AvatarFallback>
          </Avatar>
          <CellStack
            primary={
              <span className="flex items-center gap-1.5">
                {original.name}
                {original.is_me && <StatusPill size="sm" tone="brand">You</StatusPill>}
              </span>
            }
            secondary={original.email}
          />
        </Link>
      ),
    },
    {
      id: 'roles',
      header: 'Roles',
      cell: ({ row: { original } }) =>
        original.roles.length ? (
          <span className="flex flex-wrap gap-1">
            {original.roles.map((role) => (
              <StatusPill key={role.uid} size="sm" tone={role.status ? 'info' : 'neutral'}>
                <span className="capitalize">{role.name}</span>
                {!role.status && ' (disabled)'}
              </StatusPill>
            ))}
          </span>
        ) : (
          <span className={CELL_MUTED}>No role</span>
        ),
    },
    {
      id: 'last_access_at',
      header: 'Last signed in',
      enableSorting: true,
      cell: ({ row: { original } }) => <span className={CELL_MUTED}>{original.last_access_at ? formatDateTime(original.last_access_at) : 'Never'}</span>,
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
              aria-label={`${original.name} can sign in`}
              onCheckedChange={(on) => batch.mutate({ action: on ? 'enable' : 'disable', ids: [original.uid] }, toastHandlers())}
            />
          )}
          <SwitchLabel on={original.status}>{original.status ? 'Active' : 'Disabled'}</SwitchLabel>
        </span>
      ),
    },
    { id: 'created_at', header: 'Added', enableSorting: true, cell: ({ row: { original } }) => <span className={CELL_MUTED}>{formatDate(original.created_at)}</span> },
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
                  description: 'They can no longer sign in. This cannot be undone.',
                  pending: remove.isPending,
                  disabledReason: original.is_me ? 'Your own account' : !original.can_manage ? 'Has permissions you lack' : undefined,
                  onConfirm: (close) => remove.mutate(original.uid, toastHandlers(close)),
                }
              : undefined
          }
        >
          {original.is_me ? (
            <RowActionsItem icon={Pencil} to="/account">
              Your account
            </RowActionsItem>
          ) : (
            <RowActionsItem icon={Pencil} to={`/admin/administrators/${original.uid}/show`}>
              {canEdit && original.can_manage ? 'Edit' : 'View'}
            </RowActionsItem>
          )}
        </RowActions>
      ),
    },
  ]

  const run = (action: Batch['action']) => (close?: () => void) => batch.mutate({ action, ids: selected }, toastHandlers(() => (clear(), close?.())))

  return (
    <>
      <PageHeader
        eyebrow="Administrators"
        title="Administrators"
        description="People who sign in to the admin portal. What they can do comes from their roles."
        actions={
          <>
            <ExportButton path="/admin/administrators/export" fileName="administrators.xlsx" />
            {can('create administrator') && (
              <Button asChild>
                <Link to="/admin/administrators/create">
                  <Plus />
                  New administrator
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
        onRowClick={(row) => navigate(row.is_me ? '/account' : `/admin/administrators/${row.uid}/show`)}
        {...list.table}
        emptyTitle={list.filtered ? 'No administrator matches these filters.' : 'No other administrator yet.'}
        getRowId={getId}
        itemNoun="administrators"
        toolbar={
          selected.length > 0 ? (
            <BulkBar count={selected.length} noun="administrators" onClear={clear}>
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
                <ConfirmButton title={`Delete ${plural(selected.length, 'administrator')}?`} description="They can no longer sign in. This cannot be undone." pending={batch.isPending} onConfirm={run('destroy')}>
                  <Trash2 />
                  Delete
                </ConfirmButton>
              )}
            </BulkBar>
          ) : (
            <ListToolbar
              list={list}
              placeholder="Search by name or email"
              filters={[
                {
                  key: 'status',
                  label: 'Status',
                  allLabel: 'Any status',
                  options: [
                    { value: 'active', label: 'Active' },
                    { value: 'inactive', label: 'Disabled' },
                  ],
                },
                { key: 'role', label: 'Role', allLabel: 'Any role', options: options.data?.all_roles ?? [] },
              ]}
            />
          )
        }
      />
    </>
  )
}
