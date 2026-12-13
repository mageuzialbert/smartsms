import { Pencil } from 'lucide-react'
import { Link } from 'react-router'

import { PageHeader } from '@/components/page-header'
import { RowActions, RowActionsItem } from '@/components/row-actions'
import { ErrorState, PageSkeleton } from '@/components/states'
import { SwitchLabel } from '@/components/status-pill'
import { CELL_MUTED } from '@/components/table-cells'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDate } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useCan } from '@/lib/permissions'
import { useApiAction, useApiGet } from '@/lib/resource'

import type { EmailTemplateRow } from './api'

/** /admin/email-templates (Blade: admin/settings/EmailTemplates): the emails the platform sends. */
export function EmailTemplatesPage() {
  const can = useCan()
  const canEdit = can('update email_templates')
  const query = useApiGet<EmailTemplateRow[]>('/admin/email-templates')
  const status = useApiAction(({ uid, on }: { uid: string; on: boolean }) => ['post', `/admin/email-templates/${uid}/status`, { status: on }], ['admin'])

  return (
    <>
      <PageHeader eyebrow="Settings" title="Email templates" description="A template that is off is not sent." />
      {query.isLoading && <PageSkeleton />}
      {query.error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        </div>
      )}
      {query.data && (
        <div className="glass-panel rounded-xl py-2">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">Email</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Changed</TableHead>
                <TableHead>Sent</TableHead>
                <TableHead className="w-0">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {query.data.map((template) => (
                <TableRow key={template.uid}>
                  <TableCell className="pl-5">
                    {canEdit ? (
                      <Link to={`/admin/email-templates/${template.uid}/show`} className="font-medium text-ink hover:underline">
                        {template.name}
                      </Link>
                    ) : (
                      <span className="font-medium text-ink">{template.name}</span>
                    )}
                  </TableCell>
                  <TableCell className="max-w-80 truncate text-body text-ink">{template.subject}</TableCell>
                  <TableCell className={CELL_MUTED}>{formatDate(template.updated_at)}</TableCell>
                  <TableCell>
                    <span className="flex items-center gap-2">
                      {canEdit && (
                        <Switch
                          checked={template.status}
                          disabled={status.isPending}
                          aria-label={`Send ${template.name}`}
                          onCheckedChange={(on) => status.mutate({ uid: template.uid, on }, toastHandlers())}
                        />
                      )}
                      <SwitchLabel on={template.status}>{template.status ? 'On' : 'Off'}</SwitchLabel>
                    </span>
                  </TableCell>
                  <TableCell>
                    {canEdit && (
                      <RowActions label={`Actions for ${template.name}`}>
                        <RowActionsItem icon={Pencil} to={`/admin/email-templates/${template.uid}/show`}>
                          Edit
                        </RowActionsItem>
                      </RowActions>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  )
}
