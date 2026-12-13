import { useState } from 'react'
import { Download, Loader2, Upload } from 'lucide-react'
import { Link } from 'react-router'
import { toast } from 'sonner'

import { EmptyState, ErrorState, SectionLoader } from '@/components/states'
import { StatusPill, type StatusTone } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { errorMessage } from '@/lib/api'
import { downloadFile } from '@/lib/download'
import { formatDateTime, formatNumber } from '@/lib/format'
import { useCan } from '@/lib/permissions'

import { useImportHistory, type GroupDetail, type ImportJob } from './api'

const STATUS: Record<string, { tone: StatusTone; label: string }> = {
  queued: { tone: 'info', label: 'Waiting' },
  running: { tone: 'brand', label: 'Importing' },
  done: { tone: 'success', label: 'Done' },
  failed: { tone: 'danger', label: 'Failed' },
}

/** The Import history tab: file imports, their progress, and the rows that failed. */
export function GroupImportsTab({ group }: { group: GroupDetail }) {
  const can = useCan()
  const history = useImportHistory(group.uid)
  const [downloading, setDownloading] = useState<number | null>(null)

  const downloadFailed = async (job: ImportJob) => {
    setDownloading(job.id)
    try {
      await downloadFile(`/contact-groups/${group.uid}/imports/${job.id}/failed`, undefined, `failed-contacts-${job.id}.csv`)
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setDownloading(null)
    }
  }

  return (
    <div className="glass-panel overflow-hidden rounded-xl">
      {history.isLoading ? (
        <SectionLoader className="py-16" />
      ) : history.error ? (
        <ErrorState error={history.error} onRetry={() => history.refetch()} />
      ) : !history.data?.length ? (
        <EmptyState
          title="No file has been imported into this group yet."
          action={
            can('create_contact') ? (
              <Button asChild size="sm">
                <Link to={`/contacts/${group.uid}/import`}>
                  <Upload />
                  Import contacts
                </Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Started</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-[40%] min-w-56">Progress</TableHead>
              <TableHead className="text-right">Rows</TableHead>
              <TableHead className="text-right">Failed</TableHead>
              <TableHead className="w-0">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {history.data.map((job) => {
              const status = STATUS[job.status] ?? { tone: 'neutral' as const, label: job.status }
              const percent = job.status === 'done' ? 100 : Math.round(job.percentage)
              // The progress message ("being queued…") is only news while the import runs.
              const note = job.status === 'failed' ? (job.error ?? job.message) : job.status === 'done' ? null : job.message
              return (
                <TableRow key={job.id}>
                  <TableCell className="text-body whitespace-nowrap text-ink">{formatDateTime(job.created_at)}</TableCell>
                  <TableCell>
                    <StatusPill tone={status.tone}>{status.label}</StatusPill>
                  </TableCell>
                  <TableCell className="max-w-0">
                    <div className="flex items-center gap-2">
                      <Progress value={percent} className="h-1.5" aria-label={`Import ${job.id} progress`} />
                      <span className="w-10 text-right text-meta text-ink-muted tabular-nums">{percent}%</span>
                    </div>
                    {note && (
                      <p title={note} className={`mt-1 line-clamp-2 text-meta break-words whitespace-normal ${job.status === 'failed' ? 'text-destructive' : 'text-ink-muted'}`}>
                        {note}
                      </p>
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {job.total > 0 ? `${formatNumber(job.processed)} / ${formatNumber(job.total)}` : '—'}
                  </TableCell>
                  <TableCell className={job.failed > 0 ? 'text-right text-destructive tabular-nums' : 'text-right text-ink-muted tabular-nums'}>
                    {formatNumber(job.failed)}
                  </TableCell>
                  <TableCell>
                    {job.has_failed_rows && (
                      <Button size="sm" variant="outline" disabled={downloading === job.id} onClick={() => downloadFailed(job)}>
                        {downloading === job.id ? <Loader2 className="animate-spin" /> : <Download />}
                        Failed rows
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      )}
    </div>
  )
}
