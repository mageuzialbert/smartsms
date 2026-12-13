import { PageHeader } from '@/components/page-header'
import { MessagesTable } from '@/features/reports/messages-table'
import { useApiGet } from '@/lib/resource'

import { adminReportScope, type ReportOptions } from './api'

/** /admin/reports/history (Blade: admin/Reports/all_messages): every customer's messages. */
export function SmsHistoryPage() {
  const options = useApiGet<ReportOptions>('/admin/reports/options', undefined, { staleTime: 60_000 })
  return (
    <>
      <PageHeader eyebrow="Reports" title="SMS history" description="Every message sent or received by any customer. Pick a status tile to filter." />
      <MessagesTable scope={adminReportScope(options.data)} exportName="sms-history" />
    </>
  )
}
