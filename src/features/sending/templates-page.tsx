import { Pencil, Plus, Power, PowerOff, Trash2 } from 'lucide-react'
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
import { useListSelection, useListState } from '@/hooks/use-list-state'
import { formatDate, plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useApiAction, useApiList } from '@/lib/resource'

import type { TemplateRow } from './api'
import { TEMPLATE_APPROVAL } from './statuses'

const getId = (row: TemplateRow) => row.uid
const STATUS_FILTER = [
  { value: 'active', label: 'On' },
  { value: 'inactive', label: 'Off' },
]

type Batch = { action: 'enable' | 'disable' | 'destroy'; ids: string[] }

/** /templates: saved SMS texts (Blade: customer/Templates/index). */
export function TemplatesPage() {
  const list = useListState({ defaultSort: '-created_at' })
  const query = useApiList<TemplateRow>('/templates', list.params)
  const rows = query.data?.data
  const { selected, setSelected, clear } = useListSelection(list.params, rows, getId)
  const batch = useApiAction((input: Batch) => ['post', '/templates/batch', input])
  const remove = useApiAction((uid: string) => ['delete', `/templates/${uid}`])

  const columns: ColumnDef<TemplateRow>[] = [
    selectColumn({ rows: rows ?? [], getId, getLabel: (row) => row.name, selected, onChange: setSelected, noun: 'templates' }),
    {
      id: 'name',
      header: 'Template',
      enableSorting: true,
      cell: ({ row: { original } }) => (
        <Link to={`/templates/${original.uid}/show`} className="block max-w-md hover:underline">
          <CellStack primary={original.name} secondary={<span className="line-clamp-1">{original.message}</span>} />
        </Link>
      ),
    },
    {
      id: 'approved',
      header: 'Review',
      cell: ({ row: { original } }) => {
        const approval = TEMPLATE_APPROVAL[original.approved] ?? { tone: 'neutral' as const, label: original.approved }
        return <StatusPill tone={approval.tone}>{approval.label}</StatusPill>
      },
    },
    {
      id: 'status',
      header: 'On',
      enableSorting: true,
      cell: ({ row: { original } }) => (
        <Switch
          checked={original.status}
          disabled={batch.isPending || (!original.status && original.approved !== 'approved')}
          aria-label={`${original.name} is ${original.status ? 'on' : 'off'}`}
          onCheckedChange={(on) => batch.mutate({ action: on ? 'enable' : 'disable', ids: [original.uid] }, toastHandlers())}
        />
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
          deleteAction={{
            title: `Delete ${original.name}?`,
            description: 'The template is removed. Messages already sent are not affected.',
            pending: remove.isPending,
            onConfirm: (close) => remove.mutate(original.uid, toastHandlers(close)),
          }}
        >
          <RowActionsItem icon={Pencil} to={`/templates/${original.uid}/show`}>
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
        eyebrow="Sending"
        title="SMS templates"
        actions={
          <Button asChild>
            <Link to="/templates/create">
              <Plus />
              New template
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
        emptyTitle={list.filtered ? 'No template matches these filters.' : 'You have no template yet.'}
        emptyAction={
          list.filtered ? (
            <Button variant="outline" size="sm" onClick={list.clearFilters}>
              Clear filters
            </Button>
          ) : undefined
        }
        getRowId={getId}
        itemNoun="templates"
        toolbar={
          selected.length > 0 ? (
            <BulkBar count={selected.length} noun="templates" onClear={clear}>
              <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => run('enable')()}>
                <Power />
                Turn on
              </Button>
              <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => run('disable')()}>
                <PowerOff />
                Turn off
              </Button>
              <ConfirmButton
                title={`Delete ${plural(selected.length, 'template')}?`}
                description="This cannot be undone."
                pending={batch.isPending}
                onConfirm={run('destroy')}
              >
                <Trash2 />
                Delete
              </ConfirmButton>
            </BulkBar>
          ) : (
            <ListToolbar list={list} placeholder="Search templates" filters={[{ key: 'status', label: 'Status', allLabel: 'On or off', options: STATUS_FILTER }]} />
          )
        }
      />
    </>
  )
}
