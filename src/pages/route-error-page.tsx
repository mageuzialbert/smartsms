import { AlertTriangle, RotateCw } from 'lucide-react'
import { Link, useRouteError } from 'react-router'

import { Button } from '@/components/ui/button'

/** A screen's code failed to download: usually the app was updated since this tab opened. */
function isStaleBuild(error: unknown) {
  return error instanceof TypeError && /dynamically imported module|module script failed/i.test(error.message)
}

/**
 * Shown in place of a screen that crashed or could not load, inside the
 * shell so the menu still works.
 */
export function RouteErrorPage() {
  const error = useRouteError()
  const stale = isStaleBuild(error)
  if (!stale) console.error(error)

  return (
    <div role="alert" className="glass-panel mx-auto mt-10 flex max-w-md flex-col items-center gap-3 rounded-xl px-6 py-12 text-center">
      <AlertTriangle className="size-6 text-destructive" aria-hidden />
      <h1 className="text-base font-semibold text-ink">{stale ? 'The app has been updated' : 'This screen could not open'}</h1>
      <p className="text-sm text-ink-muted">
        {stale ? 'Reload to get the latest version.' : 'Reload to try again. If it keeps happening, tell your administrator.'}
      </p>
      <div className="mt-1 flex gap-2">
        <Button size="sm" onClick={() => window.location.reload()}>
          <RotateCw />
          Reload
        </Button>
        <Button asChild size="sm" variant="outline">
          <Link to="/" reloadDocument>
            Go to Home
          </Link>
        </Button>
      </div>
    </div>
  )
}
