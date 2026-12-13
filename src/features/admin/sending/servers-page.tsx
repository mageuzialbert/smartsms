import { Coins, Pencil, Plus, Power, PowerOff, Smartphone, Trash2 } from 'lucide-react'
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
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { useListSelection, useListState } from '@/hooks/use-list-state'
import { plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useCan } from '@/lib/permissions'
import { useApiAction, useApiList } from '@/lib/resource'

import { FEATURE_LABELS, quotaLabel, type SendingServerRow } from './api'

const getId = (row: SendingServerRow) => row.uid
type Batch = { action: 'enable' | 'disable' | 'destroy'; ids: string[] }

const TYPE_LABEL: Record<string, string> = { http: 'HTTP', smpp: 'SMPP', whatsapp: 'WhatsApp' }

/** /admin/sending-servers (Blade: admin/SendingServer/index): the gateways messages go out through. */
export function SendingServersPage() {
  const can = useCan()
  const navigate = useNavigate()
  const list = useListState({ defaultSort: 'name', filterKeys: ['status', 'type'] })
  const query = useApiList<SendingServerRow>('/admin/sending-servers', list.params)
  const rows = query.data?.data
  const billing = Boolean((query.data?.meta as { gateway_wise_billing?: boolean } | undefined)?.gateway_wise_billing)
  const { selected, setSelected, clear } = useListSelection(list.params, rows, getId)
  const batch = useApiAction((input: Batch) => ['post', '/admin/sending-servers/batch', input], ['admin'])
  const remove = useApiAction((uid: string) => ['delete', `/admin/sending-servers/${uid}`], ['admin'])
  const canEdit = can('edit sending_servers')

  const columns: ColumnDef<SendingServerRow>[] = [
    selectColumn({ rows: rows ?? [], getId, getLabel: (row) => row.name, selected, onChange: setSelected, noun: 'servers' }),
    {
      id: 'name',
      header: 'Server',
      enableSorting: true,
      cell: ({ row: { original } }) => (
        <CellStack primary={original.name} secondary={original.custom ? 'Custom HTTP gateway' : `${original.settings} · ${TYPE_LABEL[original.type] ?? original.type}`} />
      ),
    },
    {
      id: 'features',
      header: 'Can send',
      cell: ({ row: { original } }) =>
        original.features.length ? (
          <div className="flex flex-wrap gap-1">
            {original.features.map((feature) => (
              <StatusPill key={feature} tone="info" size="sm">
                {FEATURE_LABELS[feature] ?? feature}
              </StatusPill>
            ))}
          </div>
        ) : (
          <span className={CELL_MUTED}>—</span>
        ),
    },
    {
      id: 'quota_value',
      header: 'Speed limit',
      enableSorting: true,
      cell: ({ row: { original } }) => <span className="text-body text-ink tabular-nums">{quotaLabel(original.quota)}</span>,
    },
    {
      id: 'in_use',
      header: 'Used by',
      meta: { className: 'text-right' },
      cell: ({ row: { original } }) =>
        original.in_use ? <span className="text-body text-ink tabular-nums">{plural(original.in_use, 'route')}</span> : <span className={CELL_MUTED}>Not used</span>,
    },
    {
      id: 'status',
      header: 'Status',
      enableSorting: true,
      cell: ({ row: { original } }) => (
        <span className="flex items-center gap-2" onClick={(event) => event.stopPropagation()}>
          {canEdit && (
            <Switch
              checked={original.status}
              disabled={batch.isPending}
              aria-label={`${original.name} sends messages`}
              onCheckedChange={(on) => batch.mutate({ action: on ? 'enable' : 'disable', ids: [original.uid] }, toastHandlers())}
            />
          )}
          <SwitchLabel on={original.status}>{original.status ? 'On' : 'Off'}</SwitchLabel>
        </span>
      ),
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      meta: { className: 'w-0', hideable: false },
      cell: ({ row: { original } }) => (
        <RowActions
          label={`Actions for ${original.name}`}
          deleteAction={
            can('delete sending_servers')
              ? {
                  title: `Delete ${original.name}?`,
                  description: 'Messages can no longer go out through it. Customers who chose it for API sending go back to the default.',
                  disabledReason: original.in_use ? `Plans or customers send through it (${plural(original.in_use, 'route')}). Pick another server for them first.` : undefined,
                  pending: remove.isPending,
                  onConfirm: (close) => remove.mutate(original.uid, toastHandlers(close)),
                }
              : undefined
          }
        >
          {canEdit && (
            <RowActionsItem icon={Pencil} to={`/admin/sending-servers/${original.uid}/show`}>
              Edit
            </RowActionsItem>
          )}
          {canEdit && billing && !original.custom && (
            <RowActionsItem icon={Coins} to={`/admin/sending-servers/${original.uid}/show?tab=billing`}>
              Country prices
            </RowActionsItem>
          )}
          {canEdit && original.is_whatsender && (
            <RowActionsItem icon={Smartphone} to={`/admin/sending-servers/${original.uid}/device`}>
              Device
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
        eyebrow="Sending"
        title="Sending servers"
        description="The gateways messages go out through. Plans and customers pick a server per country and channel."
        actions={
          <>
            <ExportButton path="/admin/sending-servers/export" fileName="sending-servers.xlsx" />
            {can('create sending_servers') && (
              <Button asChild>
                <Link to="/admin/sending-servers/select">
                  <Plus />
                  Add server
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
        {...list.table}
        emptyTitle={list.filtered ? 'No server matches these filters.' : 'No sending server yet.'}
        getRowId={getId}
        itemNoun="servers"
        onRowClick={canEdit ? (row) => navigate(`/admin/sending-servers/${row.uid}/show`) : undefined}
        toolbar={
          selected.length > 0 ? (
            <BulkBar count={selected.length} noun="servers" onClear={clear}>
              <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => run('enable')()}>
                <Power />
                Turn on
              </Button>
              <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => run('disable')()}>
                <PowerOff />
                Turn off
              </Button>
              {can('delete sending_servers') && (
                <ConfirmButton
                  title={`Delete ${plural(selected.length, 'server')}?`}
                  description="Servers plans or customers send through are skipped."
                  pending={batch.isPending}
                  onConfirm={run('destroy')}
                >
                  <Trash2 />
                  Delete
                </ConfirmButton>
              )}
            </BulkBar>
          ) : (
            <ListToolbar
              list={list}
              placeholder="Search by name or gateway"
              filters={[
                {
                  key: 'status',
                  label: 'Status',
                  allLabel: 'Any status',
                  options: [
                    { value: 'active', label: 'On' },
                    { value: 'inactive', label: 'Off' },
                  ],
                },
                {
                  key: 'type',
                  label: 'Type',
                  allLabel: 'Any type',
                  options: [
                    { value: 'http', label: 'HTTP' },
                    { value: 'smpp', label: 'SMPP' },
                    { value: 'whatsapp', label: 'WhatsApp' },
                    { value: 'custom', label: 'Custom HTTP' },
                  ],
                },
              ]}
            />
          )
        }
      />
    </>
  )
}
