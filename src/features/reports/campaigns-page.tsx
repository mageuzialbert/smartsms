import { BarChart3, Pause, Pencil, Play, RotateCcw, Trash2 } from 'lucide-react'
import { Link } from 'react-router'
import type { ColumnDef } from '@tanstack/react-table'

import { ConfirmButton } from '@/components/confirm-button'
import { DataTable } from '@/components/data-table'
import { ExportButton } from '@/components/export-button'
import { ListToolbar } from '@/components/list-toolbar'
import { PageHeader } from '@/components/page-header'
import { RowActions, RowActionsItem } from '@/components/row-actions'
import { BulkBar, selectColumn } from '@/components/selection'
import { CELL_MUTED, CellStack } from '@/components/table-cells'
import { Button } from '@/components/ui/button'
import { useListSelection, useListState } from '@/hooks/use-list-state'
import { formatDateTime, formatNumber, plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useApiAction, useApiList } from '@/lib/resource'
import { cn } from '@/lib/utils'

import { CAMPAIGN_STATUS, SMS_TYPES, type CampaignRow } from './api'
import { CampaignStatus } from './campaign-status'

const getId = (row: CampaignRow) => row.uid
const STATUS_OPTIONS = Object.entries(CAMPAIGN_STATUS).map(([value, item]) => ({ value, label: item.label }))
const TYPE_OPTIONS = Object.entries(SMS_TYPES).map(([value, label]) => ({ value, label }))

/** /reports/campaigns (Blade: customer/Reports/campaigns). */
export function CampaignsPage() {
  const list = useListState({ defaultSort: '-created_at', filterKeys: ['status', 'type'] })
  const query = useApiList<CampaignRow>('/campaigns', list.params)
  const rows = query.data?.data
  const canDelete = (query.data?.meta as { can_delete?: boolean } | undefined)?.can_delete ?? false
  const { selected, setSelected, clear } = useListSelection(list.params, rows, getId)
  const run = useApiAction((input: { uid: string; action: 'pause' | 'restart' | 'resend' }) => ['post', `/campaigns/${input.uid}/${input.action}`])
  const remove = useApiAction((uid: string) => ['delete', `/campaigns/${uid}`])
  const batch = useApiAction((ids: string[]) => ['post', '/campaigns/batch', { action: 'destroy', ids }])

  const columns: ColumnDef<CampaignRow>[] = [
    ...(canDelete ? [selectColumn({ rows: rows ?? [], getId, getLabel: (row) => row.name, selected, onChange: setSelected, noun: 'campaigns' })] : []),
    {
      id: 'campaign_name',
      header: 'Campaign',
      enableSorting: true,
      cell: ({ row: { original } }) => (
        <Link to={`/reports/campaigns/${original.uid}/overview`} className="hover:underline">
          <CellStack
            primary={original.name}
            secondary={`${SMS_TYPES[original.sms_type] ?? original.sms_type}${original.schedule_type === 'recurring' ? ' · Repeats' : ''}${original.upload_type === 'file' ? ' · From a file' : ''}`}
          />
        </Link>
      ),
    },
    {
      id: 'recipients',
      header: 'Recipients',
      meta: { className: 'text-right' },
      cell: ({ row: { original } }) => <span className="text-body font-semibold text-ink tabular-nums">{formatNumber(original.recipients)}</span>,
    },
    {
      id: 'delivered',
      header: 'Delivered',
      meta: { className: 'text-right' },
      cell: ({ row: { original } }) => <span className={cn(CELL_MUTED, 'tabular-nums')}>{formatNumber(original.delivered)}</span>,
    },
    { id: 'status', header: 'Status', enableSorting: true, cell: ({ row: { original } }) => <CampaignStatus status={original.status} /> },
    {
      id: 'run_at',
      header: 'Runs at',
      enableSorting: true,
      cell: ({ row: { original } }) => <span className={CELL_MUTED}>{formatDateTime(original.run_at ?? original.created_at)}</span>,
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      meta: { className: 'w-0', hideable: false },
      cell: ({ row: { original } }) => (
        <RowActions
          label={`Actions for ${original.name}`}
          busy={run.isPending}
          deleteAction={
            canDelete
              ? {
                  title: `Delete ${original.name}?`,
                  description: 'The campaign and its delivery history are removed. This cannot be undone.',
                  pending: remove.isPending,
                  onConfirm: (close) => remove.mutate(original.uid, toastHandlers(close)),
                }
              : undefined
          }
        >
          <RowActionsItem icon={BarChart3} to={`/reports/campaigns/${original.uid}/overview`}>
            Overview
          </RowActionsItem>
          {original.can_edit && (
            <RowActionsItem icon={Pencil} to={`/reports/campaigns/${original.uid}/edit`}>
              Edit
            </RowActionsItem>
          )}
          {original.can_pause && (
            <RowActionsItem icon={Pause} onSelect={() => run.mutate({ uid: original.uid, action: 'pause' }, toastHandlers())}>
              Pause
            </RowActionsItem>
          )}
          {original.can_restart && (
            <RowActionsItem icon={Play} onSelect={() => run.mutate({ uid: original.uid, action: 'restart' }, toastHandlers())}>
              Restart
            </RowActionsItem>
          )}
          {original.can_resend && (
            <RowActionsItem icon={RotateCcw} onSelect={() => run.mutate({ uid: original.uid, action: 'resend' }, toastHandlers())}>
              Resend to undelivered
            </RowActionsItem>
          )}
        </RowActions>
      ),
    },
  ]

  return (
    <>
      <PageHeader eyebrow="Reports" title="Campaigns" />
      <DataTable
        columns={columns}
        rows={rows}
        meta={query.data?.meta}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        {...list.table}
        emptyTitle={list.filtered ? 'No campaign matches these filters.' : 'You have not sent a campaign yet.'}
        emptyAction={
          list.filtered ? (
            <Button variant="outline" size="sm" onClick={list.clearFilters}>
              Clear filters
            </Button>
          ) : (
            <Button asChild size="sm">
              <Link to="/sms/campaign-builder">New campaign</Link>
            </Button>
          )
        }
        getRowId={getId}
        itemNoun="campaigns"
        toolbar={
          selected.length > 0 ? (
            <BulkBar count={selected.length} noun="campaigns" onClear={clear}>
              <ConfirmButton
                title={`Delete ${plural(selected.length, 'campaign')}?`}
                description="The campaigns and their delivery history are removed. This cannot be undone."
                pending={batch.isPending}
                onConfirm={(close) => batch.mutate(selected, toastHandlers(() => (clear(), close())))}
              >
                <Trash2 />
                Delete
              </ConfirmButton>
            </BulkBar>
          ) : (
            <ListToolbar
              list={list}
              placeholder="Search campaigns"
              filters={[
                { key: 'status', label: 'Status', allLabel: 'Any status', options: STATUS_OPTIONS },
                { key: 'type', label: 'Type', allLabel: 'Any type', options: TYPE_OPTIONS },
              ]}
              actions={<ExportButton path="/campaigns/export" fileName="campaigns.xlsx" />}
            />
          )
        }
      />
    </>
  )
}
