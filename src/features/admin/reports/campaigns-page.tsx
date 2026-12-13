import { BarChart3, CheckCheck, Trash2 } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import type { ColumnDef } from '@tanstack/react-table'

import { ConfirmButton } from '@/components/confirm-button'
import { DataTable } from '@/components/data-table'
import { ExportButton } from '@/components/export-button'
import { ListToolbar } from '@/components/list-toolbar'
import { PageHeader } from '@/components/page-header'
import { RowActions, RowActionsItem } from '@/components/row-actions'
import { BulkBar, selectColumn } from '@/components/selection'
import { CELL_MUTED, CellStack } from '@/components/table-cells'
import { CAMPAIGN_STATUS, SMS_TYPES } from '@/features/reports/api'
import { CampaignStatus } from '@/features/reports/campaign-status'
import { useListSelection, useListState } from '@/hooks/use-list-state'
import { formatDateTime, formatNumber, plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useApiAction, useApiGet, useApiList } from '@/lib/resource'

import type { AdminCampaignRow, ReportOptions } from './api'

const getId = (row: AdminCampaignRow) => row.uid
const STATUS_OPTIONS = Object.entries(CAMPAIGN_STATUS).map(([value, item]) => ({ value, label: item.label }))
const TYPE_OPTIONS = Object.entries(SMS_TYPES).map(([value, label]) => ({ value, label }))

/** /admin/reports/campaigns (Blade: admin/Reports/campaigns): every customer's campaigns. */
export function AdminCampaignsPage() {
  const navigate = useNavigate()
  const list = useListState({ defaultSort: '-created_at', filterKeys: ['status', 'type', 'customer'] })
  const query = useApiList<AdminCampaignRow>('/admin/campaigns', list.params)
  const options = useApiGet<ReportOptions>('/admin/reports/options', undefined, { staleTime: 60_000 })
  const rows = query.data?.data
  const { selected, setSelected, clear } = useListSelection(list.params, rows, getId)
  const markDelivered = useApiAction((uid: string) => ['post', `/admin/campaigns/${uid}/mark-delivered`], ['admin'])
  const remove = useApiAction((uid: string) => ['delete', `/admin/campaigns/${uid}`], ['admin'])
  const batch = useApiAction((ids: string[]) => ['post', '/admin/campaigns/batch', { action: 'destroy', ids }], ['admin'])
  const overview = (uid: string) => `/admin/reports/campaigns/${uid}/overview`

  const columns: ColumnDef<AdminCampaignRow>[] = [
    selectColumn({ rows: rows ?? [], getId, getLabel: (row) => row.name, selected, onChange: setSelected, noun: 'campaigns' }),
    {
      id: 'campaign_name',
      header: 'Campaign',
      enableSorting: true,
      cell: ({ row: { original } }) => (
        <Link to={overview(original.uid)} className="hover:underline">
          <CellStack
            primary={original.name}
            secondary={`${SMS_TYPES[original.sms_type] ?? original.sms_type}${original.schedule_type === 'recurring' ? ' · Repeats' : ''}${original.upload_type === 'file' ? ' · From a file' : ''}`}
          />
        </Link>
      ),
    },
    {
      id: 'customer',
      header: 'Customer',
      cell: ({ row: { original } }) =>
        original.customer ? (
          <Link to={`/admin/customers/${original.customer.uid}/show`} className="hover:underline" onClick={(event) => event.stopPropagation()}>
            <CellStack primary={original.customer.name} secondary={original.customer.email} />
          </Link>
        ) : (
          <span className={CELL_MUTED}>Deleted customer</span>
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
      cell: ({ row: { original } }) => <span className="text-body text-ink tabular-nums">{formatNumber(original.delivered)}</span>,
    },
    { id: 'status', header: 'Status', enableSorting: true, cell: ({ row: { original } }) => <CampaignStatus status={original.status} /> },
    {
      id: 'run_at',
      header: 'Runs',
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
          busy={markDelivered.isPending}
          deleteAction={{
            title: `Delete ${original.name}?`,
            description: 'Anything not sent yet is stopped. The messages already sent stay in the history.',
            pending: remove.isPending,
            onConfirm: (close) => remove.mutate(original.uid, toastHandlers(close)),
          }}
        >
          <RowActionsItem icon={BarChart3} to={overview(original.uid)}>
            Overview
          </RowActionsItem>
          {original.can_mark_delivered && (
            <RowActionsItem icon={CheckCheck} onSelect={() => markDelivered.mutate(original.uid, toastHandlers())}>
              Mark as delivered
            </RowActionsItem>
          )}
        </RowActions>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Reports"
        title="Campaigns"
        description="Every customer's campaigns. Mark one as delivered to stop what is left of it."
        actions={<ExportButton path="/admin/campaigns/export" params={list.params} fileName="campaigns.xlsx" />}
      />
      <DataTable
        columns={columns}
        rows={rows}
        meta={query.data?.meta}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        onRowClick={(row) => navigate(overview(row.uid))}
        {...list.table}
        emptyTitle={list.filtered ? 'No campaign matches these filters.' : 'No campaign yet.'}
        getRowId={getId}
        itemNoun="campaigns"
        toolbar={
          selected.length > 0 ? (
            <BulkBar count={selected.length} noun="campaigns" onClear={clear}>
              <ConfirmButton
                title={`Delete ${plural(selected.length, 'campaign')}?`}
                description="Anything not sent yet is stopped. The messages already sent stay in the history."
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
              placeholder="Search by campaign or customer"
              filters={[
                { key: 'status', label: 'Status', allLabel: 'Any status', options: STATUS_OPTIONS },
                { key: 'type', label: 'Type', allLabel: 'Any type', options: TYPE_OPTIONS },
                { key: 'customer', label: 'Customer', allLabel: 'All customers', options: options.data?.customers ?? [] },
              ]}
            />
          )
        }
      />
    </>
  )
}
