import { ArrowRight, Cake } from 'lucide-react'
import { Link } from 'react-router'

import { PageHeader } from '@/components/page-header'

/** /automations/create: pick what to automate (Blade: customer/Automations/create). */
export function AutomationCreatePage() {
  return (
    <>
      <PageHeader eyebrow="Automations" title="New automation" />
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <li>
          <Link
            to="/automations/say-happy-birthday"
            className="glass-panel group flex h-full items-start gap-3 rounded-xl p-5 transition-colors hover:border-input focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-strong">
              <Cake className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-title font-semibold text-ink">Say happy birthday</span>
              <span className="mt-0.5 block text-body text-ink-muted">Wish each contact a happy birthday on the day, or a few days before.</span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-ink-soft transition group-hover:translate-x-0.5 group-hover:text-ink" />
          </Link>
        </li>
      </ul>
    </>
  )
}
