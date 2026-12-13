import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router'

import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { Button } from '@/components/ui/button'
import { useApiGet } from '@/lib/resource'
import { cn } from '@/lib/utils'

import type { Docs, DocsKind } from './api'

const TITLES: Record<DocsKind, { title: string; other: string; otherPath: string }> = {
  api: { title: 'API documents', other: 'HTTP docs', otherPath: '/developers/http-docs' },
  http: { title: 'HTTP API documents', other: 'API docs', otherPath: '/developers/docs' },
}

/**
 * /developers/docs and /developers/http-docs: every endpoint with its
 * parameters, an example request and the answers. The content is the classic
 * docs templates rendered by the server (Blade: customer/Developers/documentation).
 */
export function DocsPage({ kind }: { kind: DocsKind }) {
  const docs = useApiGet<Docs>(`/developers/docs/${kind}`, undefined, { staleTime: 5 * 60_000 })
  const meta = TITLES[kind]

  return (
    <>
      <PageHeader
        eyebrow="Developers"
        title={meta.title}
        actions={
          <>
            <Button asChild variant="ghost">
              <Link to="/developers">
                <ArrowLeft />
                Developers
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to={meta.otherPath}>{meta.other}</Link>
            </Button>
          </>
        }
      />
      {docs.isLoading && <PageSkeleton />}
      {docs.error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={docs.error} onRetry={() => docs.refetch()} />
        </div>
      )}
      {docs.data && (
        <div className="grid gap-4 lg:grid-cols-[13rem_1fr]">
          <nav aria-label="Sections" className="lg:sticky lg:top-[calc(var(--shell-top)+1rem)] lg:h-fit">
            <ul className="glass-panel flex gap-1 overflow-x-auto rounded-xl p-2 lg:flex-col">
              {docs.data.sections.map((section) => (
                <li key={section.id} className="shrink-0">
                  <a
                    href={`#docs-${section.id}`}
                    className={cn('block rounded-lg px-3 py-2 text-body font-medium text-ink-muted transition hover:bg-raised-strong hover:text-ink')}
                  >
                    {section.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="grid min-w-0 gap-4">
            <p className="text-body text-ink-muted">{docs.data.intro}</p>
            {docs.data.sections.map((section) => (
              <section
                key={section.id}
                id={`docs-${section.id}`}
                aria-labelledby={`docs-${section.id}-title`}
                className="glass-panel min-w-0 scroll-mt-[calc(var(--shell-top)+1rem)] rounded-xl p-5 md:p-6"
              >
                <h2 id={`docs-${section.id}-title`} className="text-heading font-extrabold text-ink">
                  {section.title} API
                </h2>
                {/* Rendered by our server from the docs templates; values in it are escaped there. */}
                <div className="api-docs mt-3" dangerouslySetInnerHTML={{ __html: section.html }} />
              </section>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
