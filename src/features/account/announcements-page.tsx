import { ArrowLeft, CheckCheck } from 'lucide-react'
import { Link, useParams } from 'react-router'
import type { ColumnDef } from '@tanstack/react-table'

import { DataTable } from '@/components/data-table'
import { ListToolbar } from '@/components/list-toolbar'
import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { CELL_MUTED } from '@/components/table-cells'
import { Button } from '@/components/ui/button'
import { useListState } from '@/hooks/use-list-state'
import { formatDate, formatDateTime } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useApiAction, useApiGet, useApiList } from '@/lib/resource'
import { cn } from '@/lib/utils'

import type { Announcement, AnnouncementRow } from './api'

const STATUS_FILTER = [
  { value: 'unread', label: 'Unread' },
  { value: 'read', label: 'Read' },
]

/** /announcements: news from the platform (Blade: dashboard announcements and their list). */
export function AnnouncementsPage() {
  const list = useListState({ defaultSort: '-created_at', filterKeys: ['status'] })
  const query = useApiList<AnnouncementRow>('/announcements', list.params)
  const unread = (query.data?.meta as { unread?: number } | undefined)?.unread ?? 0
  const readAll = useApiAction(() => ['post', '/announcements/read-all'], ['announcements', 'dashboard'])

  const columns: ColumnDef<AnnouncementRow>[] = [
    {
      id: 'title',
      header: 'Announcement',
      enableSorting: true,
      cell: ({ row: { original } }) => (
        <Link to={`/announcements/${original.uid}`} className="flex items-start gap-2 hover:underline">
          {!original.read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
          <span className={cn('text-body', original.read ? 'text-ink-muted' : 'font-semibold text-ink')}>{original.title}</span>
        </Link>
      ),
    },
    {
      id: 'created_at',
      header: 'Posted',
      enableSorting: true,
      cell: ({ row: { original } }) => <span className={CELL_MUTED}>{formatDate(original.created_at)}</span>,
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Account"
        title="Announcements"
        actions={
          unread > 0 && (
            <Button variant="outline" disabled={readAll.isPending} onClick={() => readAll.mutate(undefined, toastHandlers())}>
              <CheckCheck />
              Mark all read
            </Button>
          )
        }
      />
      <DataTable
        columns={columns}
        rows={query.data?.data}
        meta={query.data?.meta}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        {...list.table}
        emptyTitle={list.filtered ? 'No announcement matches these filters.' : 'There is no announcement yet.'}
        getRowId={(row) => row.uid}
        itemNoun="announcements"
        toolbar={<ListToolbar list={list} placeholder="Search announcements" filters={[{ key: 'status', label: 'Status', allLabel: 'All', options: STATUS_FILTER }]} />}
      />
    </>
  )
}

/** /announcements/:uid: one announcement; opening it marks it read. */
export function AnnouncementPage() {
  const { uid } = useParams()
  const announcement = useApiGet<Announcement>(`/announcements/${uid}`)

  return (
    <>
      <PageHeader
        eyebrow="Announcements"
        title={announcement.data?.title ?? 'Announcement'}
        actions={
          <Button asChild variant="outline">
            <Link to="/announcements">
              <ArrowLeft />
              All announcements
            </Link>
          </Button>
        }
      />
      {announcement.isLoading && <PageSkeleton />}
      {announcement.error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={announcement.error} onRetry={() => announcement.refetch()} />
        </div>
      )}
      {announcement.data && (
        <article className="glass-panel mx-auto max-w-3xl rounded-xl p-6 md:p-8">
          <p className="text-meta text-ink-soft">{formatDateTime(announcement.data.created_at)}</p>
          <p className="mt-4 text-emphasis leading-relaxed whitespace-pre-line text-ink">{announcement.data.description}</p>
        </article>
      )}
    </>
  )
}
