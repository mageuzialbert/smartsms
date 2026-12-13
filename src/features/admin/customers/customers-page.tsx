import { LogIn, Pencil, Plus, Power, PowerOff, Trash2, Upload } from 'lucide-react'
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
import { formatDate, formatDateTime, formatNumber, plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useCan } from '@/lib/permissions'
import { useApiAction, useApiList } from '@/lib/resource'

import { initials, unitsLabel, type CustomerRow } from '../api'
import { useLoginAs } from './use-login-as'

const getId = (row: CustomerRow) => row.uid
const FILTERS = [
  {
    key: 'status',
    label: 'Status',
    allLabel: 'Any status',
    options: [
      { value: 'active', label: 'Active' },
      { value: 'inactive', label: 'Disabled' },
    ],
  },
  {
    key: 'type',
    label: 'Account',
    allLabel: 'All accounts',
    options: [
      { value: 'main', label: 'Main accounts' },
      { value: 'sub', label: 'Sub-accounts' },
    ],
  },
]

type Batch = { action: 'enable' | 'disable' | 'destroy'; ids: string[] }

/** /admin/customers (Blade: admin/customer/index): every customer, with status, plan and balance. */
export function CustomersPage() {
  const session = useSession()
  const can = useCan()
  const navigate = useNavigate()
  const list = useListState({ defaultSort: '-created_at', filterKeys: ['status', 'type'] })
  const query = useApiList<CustomerRow>('/admin/customers', list.params)
  const rows = query.data?.data
  const { selected, setSelected, clear } = useListSelection(list.params, rows, getId)
  const batch = useApiAction((input: Batch) => ['post', '/admin/customers/batch', input], ['admin'])
  const remove = useApiAction((uid: string) => ['delete', `/admin/customers/${uid}`], ['admin'])
  const loginAs = useLoginAs()
  const canEdit = can('edit customer')

  const columns: ColumnDef<CustomerRow>[] = [
    ...(canEdit || can('delete customer')
      ? [selectColumn({ rows: (rows ?? []).filter((row) => row.can_edit), getId, getLabel: (row) => row.name, selected, onChange: setSelected, noun: 'customers' })]
      : []),
    {
      id: 'name',
      header: 'Customer',
      enableSorting: true,
      cell: ({ row: { original } }) => (
        <Link to={`/admin/customers/${original.uid}/show`} className="flex min-w-0 items-center gap-3 hover:underline">
          <Avatar className="size-8">
            {original.image_url && <AvatarImage src={classicUrl(session, original.image_url)} alt="" />}
            <AvatarFallback className="text-meta font-semibold">{initials(original.name)}</AvatarFallback>
          </Avatar>
          <CellStack
            primary={
              <span className="flex items-center gap-1.5">
                {original.name}
                {original.is_admin && <StatusPill size="sm" tone="brand">Admin</StatusPill>}
              </span>
            }
            secondary={original.parent ? `${original.email} · sub-account of ${original.parent.name}` : original.email}
          />
        </Link>
      ),
    },
    {
      id: 'plan',
      header: 'Plan',
      cell: ({ row: { original } }) =>
        original.plan ? <span className="text-body text-ink">{original.plan}</span> : <span className={CELL_MUTED}>No active plan</span>,
    },
    {
      id: 'sms_unit',
      header: 'Balance',
      meta: { className: 'text-right' },
      cell: ({ row: { original } }) => <span className="text-body text-ink tabular-nums">{unitsLabel(original.sms_unit, formatNumber)}</span>,
    },
    {
      id: 'last_access_at',
      header: 'Last signed in',
      cell: ({ row: { original } }) => <span className={CELL_MUTED}>{formatDateTime(original.last_access_at)}</span>,
    },
    {
      id: 'status',
      header: 'Status',
      enableSorting: true,
      cell: ({ row: { original } }) => (
        <span className="flex items-center gap-2">
          {canEdit && original.can_edit && (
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
    {
      id: 'created_at',
      header: 'Joined',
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
          deleteAction={
            can('delete customer') && original.can_edit
              ? {
                  title: `Delete ${original.name}?`,
                  description: 'Their contacts, campaigns, reports, invoices, sender IDs and plan are deleted too. Their numbers go back on sale. This cannot be undone.',
                  pending: remove.isPending,
                  onConfirm: (close) => remove.mutate(original.uid, toastHandlers(close)),
                }
              : undefined
          }
        >
          {canEdit && original.can_edit && (
            <RowActionsItem icon={Pencil} to={`/admin/customers/${original.uid}/show`}>
              Open
            </RowActionsItem>
          )}
          {canEdit && original.can_login_as && (
            <RowActionsItem icon={LogIn} disabled={loginAs.isPending} onSelect={() => loginAs.mutate(original.uid)}>
              Log in as {original.name.split(' ')[0]}
            </RowActionsItem>
          )}
        </RowActions>
      ),
    },
  ]

  const run = (action: Batch['action']) => (close?: () => void) =>
    batch.mutate({ action, ids: selected }, toastHandlers(() => (clear(), close?.())))

  return (
    <>
      <PageHeader
        eyebrow="Customers"
        title="Customers"
        actions={
          <>
            {canEdit && <ExportButton path="/admin/customers/export" fileName="customers.xlsx" />}
            {can('create customer') && (
              <>
                <Button asChild variant="outline">
                  <Link to="/admin/customers/import">
                    <Upload />
                    Import
                  </Link>
                </Button>
                <Button asChild>
                  <Link to="/admin/customers/create">
                    <Plus />
                    New customer
                  </Link>
                </Button>
              </>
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
        {...list.table}
        onRowClick={canEdit ? (row: CustomerRow) => void (row.can_edit && navigate(`/admin/customers/${row.uid}/show`)) : undefined}
        emptyTitle={list.filtered ? 'No customer matches these filters.' : 'No customer yet.'}
        emptyAction={
          list.filtered ? (
            <Button variant="outline" size="sm" onClick={list.clearFilters}>
              Clear filters
            </Button>
          ) : undefined
        }
        getRowId={getId}
        itemNoun="customers"
        toolbar={
          selected.length > 0 ? (
            <BulkBar count={selected.length} noun="customers" onClear={clear}>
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
              {can('delete customer') && (
                <ConfirmButton
                  title={`Delete ${plural(selected.length, 'customer')}?`}
                  description="Everything they own is deleted with them. This cannot be undone."
                  pending={batch.isPending}
                  onConfirm={run('destroy')}
                >
                  <Trash2 />
                  Delete
                </ConfirmButton>
              )}
            </BulkBar>
          ) : (
            <ListToolbar list={list} placeholder="Search by name, email or ID" filters={FILTERS} />
          )
        }
      />
    </>
  )
}
