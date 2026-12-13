import { Construction, ExternalLink, SearchX } from 'lucide-react'
import { Link, useLocation } from 'react-router'

import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { classicPath, findNavEntry } from '@/config/navigation'
import { classicUrl, useSession } from '@/features/auth/session'

/**
 * Shown for menu entries whose screen has not been rebuilt in React yet,
 * and as the 404 page for unknown paths.
 */
export function NotBuiltPage() {
  const session = useSession()
  const { pathname } = useLocation()
  const entry = findNavEntry(session, pathname)

  if (!entry) {
    return (
      <Card className="mx-auto mt-10 max-w-md items-center gap-3 px-6 py-12 text-center shadow-xs">
        <SearchX className="size-7 text-muted-foreground" />
        <h1 className="text-lg font-semibold">Page not found</h1>
        <p className="text-sm text-muted-foreground">There is no screen at this address.</p>
        <Button asChild variant="outline" size="sm">
          <Link to="/">Go to dashboard</Link>
        </Button>
      </Card>
    )
  }

  const title = entry.link?.title ?? entry.section.title

  return (
    <>
      <PageHeader eyebrow={entry.link ? entry.section.title : undefined} title={title} />
      <Card className="items-center gap-3 px-6 py-14 text-center shadow-xs">
        <span className="flex size-11 items-center justify-center rounded-xl bg-brand-soft text-brand-strong">
          <Construction className="size-5" />
        </span>
        <h2 className="font-semibold">Not rebuilt yet</h2>
        <p className="max-w-sm text-sm text-muted-foreground">
          This screen is still being moved to the new app. Until then it is available in the classic view.
        </p>
        <Button asChild variant="outline" size="sm">
          <a href={classicUrl(session, classicPath(session, pathname))}>
            <ExternalLink />
            Open in classic view
          </a>
        </Button>
      </Card>
    </>
  )
}
