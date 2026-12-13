import { Mail, MailOpen, Trash2 } from 'lucide-react'
import type { ColumnDef } from '@tanstack/react-table'

import { ConfirmButton } from '@/components/confirm-button'
import { DataTable } from '@/components/data-table'
import { ListToolbar } from '@/components/list-toolbar'
import { BulkBar, selectColumn } from '@/components/selection'
import { StatusPill } from '@/components/status-pill'
import { CELL_MUTED } from '@/components/table-cells'
import { Button } from '@/components/ui/button'
import { useListSelection, useListState } from '@/hooks/use-list-state'
import { formatDateTime, plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useApiAction, useApiList } from '@/lib/resource'
import { cn } from '@/lib/utils'

import type { NotificationRow } from './api'

const getId = (row: NotificationRow) => row.uid
const STATUS_FILTER = [
  { value: 'unread', label: 'Unread' },
  { value: 'read', label: 'Read' },
]
const TYPE_LABEL: Record<string, string> = {
  senderid: 'Sender ID',
  subscription: 'Plan',
  chatbox: 'Chat',
  keyword: 'Keyword',
  number: 'Number',
  user: 'Account',
  login: 'Sign-in',
  plan: 'Plan',
  campaign: 'Campaign',
}

type Batch = { action: 'read' | 'unread' | 'destroy'; ids: string[] }

/** The account's notifications (Blade: customer notifications list), shown in the profile's Notifications tab. */
export function NotificationsList() {
  const list = useListState({ defaultSort: '-created_at', filterKeys: ['status'] })
  const query = useApiList<NotificationRow>('/notifications', list.params)
  const rows = query.data?.data
  const { selected, setSelected, clear } = useListSelection(list.params, rows, getId)
  const batch = useApiAction((input: Batch) => ['post', '/notifications/batch', input], ['notifications', 'dashboard'])

  const columns: ColumnDef<NotificationRow>[] = [
    selectColumn({ rows: rows ?? [], getId, getLabel: (row) => row.message, selected, onChange: setSelected, noun: 'notifications' }),
    {
      id: 'message',
      meta: { wide: true },
      header: 'Notification',
      cell: ({ row: { original } }) => (
        <div className="flex items-start gap-2">
          {!original.read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
          <span className={cn('text-body', original.read ? 'text-ink-muted' : 'font-semibold text-ink')}>{original.message}</span>
        </div>
      ),
    },
    {
      id: 'notification_type',
      header: 'About',
      enableSorting: true,
      cell: ({ row: { original } }) => <StatusPill tone="neutral">{TYPE_LABEL[original.type] ?? original.type}</StatusPill>,
    },
    {
      id: 'created_at',
      header: 'When',
      enableSorting: true,
      cell: ({ row: { original } }) => <span className={CELL_MUTED}>{formatDateTime(original.created_at)}</span>,
    },
  ]

  const run = (action: Batch['action']) => (close?: () => void) =>
    batch.mutate({ action, ids: selected }, toastHandlers(() => (clear(), close?.())))

  return (
    <DataTable
      columns={columns}
      rows={rows}
      meta={query.data?.meta}
      isLoading={query.isLoading}
      isFetching={query.isFetching}
      error={query.error}
      onRetry={() => query.refetch()}
      {...list.table}
      emptyTitle={list.filtered ? 'No notification matches these filters.' : 'You have no notification.'}
      getRowId={getId}
      itemNoun="notifications"
      toolbar={
        selected.length > 0 ? (
          <BulkBar count={selected.length} noun="notifications" onClear={clear}>
            <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => run('read')()}>
              <MailOpen />
              Mark read
            </Button>
            <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => run('unread')()}>
              <Mail />
              Mark unread
            </Button>
            <ConfirmButton title={`Delete ${plural(selected.length, 'notification')}?`} description="This cannot be undone." pending={batch.isPending} onConfirm={run('destroy')}>
              <Trash2 />
              Delete
            </ConfirmButton>
          </BulkBar>
        ) : (
          <ListToolbar list={list} placeholder="Search notifications" filters={[{ key: 'status', label: 'Status', allLabel: 'All', options: STATUS_FILTER }]} />
        )
      }
    />
  )
}
