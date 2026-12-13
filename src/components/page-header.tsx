import type { ReactNode } from 'react'

import { useSession } from '@/features/auth/session'
import { cn } from '@/lib/utils'

interface PageHeaderProps {
  /** Small label above the title, e.g. the menu section. Leave it out when it would repeat the title. */
  eyebrow?: string
  title: string
  /** One short line under the title, e.g. totals. */
  description?: ReactNode
  /** Filters or actions, right-aligned on wide screens. */
  actions?: ReactNode
}

export function PageHeader({ eyebrow, title, description, actions }: PageHeaderProps) {
  // On wide screens the breadcrumb already names the section, so the eyebrow is for phones (and for when breadcrumbs are off).
  const crumbs = useSession().app.theme?.breadcrumbs ?? true
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        {/* A section name equal to the title (Purchases › Purchases) says nothing twice. */}
        {eyebrow && eyebrow !== title && (
          <p className={cn('text-meta font-medium text-ink-soft', crumbs && 'md:hidden')}>{eyebrow}</p>
        )}
        <h1 className="truncate text-xl font-semibold tracking-tight text-foreground">{title}</h1>
        {description && <p className="mt-0.5 text-meta text-ink-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}
