import { Eye, Plus, Power, PowerOff, Trash2 } from 'lucide-react'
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
import { Switch } from '@/components/ui/switch'
import { SMS_TYPES } from '@/features/reports/api'
import { useListSelection, useListState } from '@/hooks/use-list-state'
import { formatDate, formatNumber, plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useApiAction, useApiList } from '@/lib/resource'

import { AUTOMATION_STATUS, type AutomationRow } from './api'

const getId = (row: AutomationRow) => row.uid
const STATUS_FILTER = Object.entries(AUTOMATION_STATUS).map(([value, item]) => ({ value, label: item.label }))

type Batch = { action: 'enable' | 'disable' | 'destroy'; ids: string[] }

/** /automations: messages sent on their own, such as birthday wishes (Blade: customer/Automations/index). */
export function AutomationsPage() {
  const list = useListState({ defaultSort: '-created_at', filterKeys: ['status'] })
  const query = useApiList<AutomationRow>('/automations', list.params)
  const rows = query.data?.data
  const { selected, setSelected, clear } = useListSelection(list.params, rows, getId)
  const batch = useApiAction((input: Batch) => ['post', '/automations/batch', input])
  const remove = useApiAction((uid: string) => ['delete', `/automations/${uid}`])

  const columns: ColumnDef<AutomationRow>[] = [
    selectColumn({ rows: rows ?? [], getId, getLabel: (row) => row.name, selected, onChange: setSelected, noun: 'automations' }),
    {
      id: 'name',
      header: 'Automation',
      enableSorting: true,
      cell: ({ row: { original } }) => (
        <Link to={`/automations/${original.uid}/show`} className="block hover:underline">
          <CellStack primary={original.name} secondary={`Happy birthday · ${original.group ?? 'Deleted group'}`} />
        </Link>
      ),
    },
    {
      id: 'contacts',
      header: 'Contacts',
      cell: ({ row: { original } }) => <span className="tabular-nums">{formatNumber(original.contacts)}</span>,
    },
    {
      id: 'sms_type',
      header: 'Type',
      enableSorting: true,
      cell: ({ row: { original } }) => <span className={CELL_MUTED}>{SMS_TYPES[original.sms_type] ?? original.sms_type}</span>,
    },
    {
      id: 'status',
      header: 'Status',
      enableSorting: true,
      cell: ({ row: { original } }) => {
        const status = AUTOMATION_STATUS[original.status] ?? { tone: 'neutral' as const, label: original.status }
        return (
          <span className="flex items-center gap-2">
            <Switch
              checked={original.status === 'active'}
              disabled={batch.isPending}
              aria-label={`${original.name} is ${status.label.toLowerCase()}`}
              onCheckedChange={(on) => batch.mutate({ action: on ? 'enable' : 'disable', ids: [original.uid] }, toastHandlers())}
            />
            <StatusPill tone={status.tone}>{status.label}</StatusPill>
          </span>
        )
      },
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
          deleteAction={{
            title: `Delete ${original.name}?`,
            description: 'The automation stops and its send history is removed.',
            pending: remove.isPending,
            onConfirm: (close) => remove.mutate(original.uid, toastHandlers(close)),
          }}
        >
          <RowActionsItem icon={Eye} to={`/automations/${original.uid}/show`}>
            Overview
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
        eyebrow="Messaging"
        title="Automations"
        actions={
          <Button asChild>
            <Link to="/automations/create">
              <Plus />
              New automation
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
        emptyTitle={list.filtered ? 'No automation matches these filters.' : 'You have no automation yet.'}
        emptyAction={
          list.filtered ? (
            <Button variant="outline" size="sm" onClick={list.clearFilters}>
              Clear filters
            </Button>
          ) : (
            <Button asChild size="sm">
              <Link to="/automations/create">New automation</Link>
            </Button>
          )
        }
        getRowId={getId}
        itemNoun="automations"
        toolbar={
          selected.length > 0 ? (
            <BulkBar count={selected.length} noun="automations" onClear={clear}>
              <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => run('enable')()}>
                <Power />
                Resume
              </Button>
              <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => run('disable')()}>
                <PowerOff />
                Pause
              </Button>
              <ConfirmButton
                title={`Delete ${plural(selected.length, 'automation')}?`}
                description="This cannot be undone."
                pending={batch.isPending}
                onConfirm={run('destroy')}
              >
                <Trash2 />
                Delete
              </ConfirmButton>
            </BulkBar>
          ) : (
            <ListToolbar list={list} placeholder="Search automations" filters={[{ key: 'status', label: 'Status', allLabel: 'Any status', options: STATUS_FILTER }]} />
          )
        }
      />
    </>
  )
}
