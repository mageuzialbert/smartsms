import { CloudDownload } from 'lucide-react'

import { FormSection } from '@/components/form/form-kit'
import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { Button } from '@/components/ui/button'
import { classicUrl, useSession } from '@/features/auth/session'
import { useApiGet } from '@/lib/resource'

import { Note } from './shared'

/** /admin/update-application (Blade: admin/settings/UpdateApplication): the running version. Updating itself stays on the classic page. */
export function UpdateApplicationPage() {
  const session = useSession()
  const query = useApiGet<{ version: string; php_version: string; laravel: string }>('/admin/update-application')
  const data = query.data

  return (
    <>
      <PageHeader eyebrow="Settings" title="Update application" description="The version this platform runs." />
      {query.isLoading && <PageSkeleton />}
      {query.error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        </div>
      )}
      {data && (
        <FormSection title="Version" icon={CloudDownload}>
          <div className="grid gap-4">
            <dl className="grid gap-3 sm:grid-cols-3">
              {[
                ['Platform', data.version],
                ['PHP', data.php_version],
                ['Laravel', data.laravel],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-meta text-ink-muted">{label}</dt>
                  <dd className="text-emphasis font-semibold text-ink">{value}</dd>
                </div>
              ))}
            </dl>
            <Note>
              Updating uploads new code and changes the database, so it is done on the classic page. Back up the files and the database first.
            </Note>
            <div className="flex justify-end">
              <Button asChild variant="outline">
                <a href={classicUrl(session, '/admin/update-application')}>Open the classic update page</a>
              </Button>
            </div>
          </div>
        </FormSection>
      )}
    </>
  )
}
