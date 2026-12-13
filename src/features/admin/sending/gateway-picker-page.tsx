import { useState } from 'react'
import { ChevronRight, Code2, Search } from 'lucide-react'
import { Link } from 'react-router'

import { PageHeader } from '@/components/page-header'
import { EmptyState } from '@/components/states'
import { StatusPill } from '@/components/status-pill'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { useApiGet } from '@/lib/resource'

import { FEATURE_LABELS, filterGateways, type GatewayKind, type GatewayOption } from './api'
import { QueryPanel } from './shared'

const KINDS: { value: GatewayKind; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'sms', label: 'SMS' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'smpp', label: 'SMPP' },
]

/** /admin/sending-servers/select (Blade: admin/SendingServer/list): pick the gateway a new server uses. */
export function GatewayPickerPage() {
  const query = useApiGet<GatewayOption[]>('/admin/sending-servers/gateways', undefined, { staleTime: 300_000 })
  const [search, setSearch] = useState('')
  const [kind, setKind] = useState<GatewayKind>('all')
  const gateways = query.data ? filterGateways(query.data, search, kind) : []

  return (
    <>
      <PageHeader eyebrow="Sending servers" title="Choose a gateway" description="Pick the provider you have an account with. Its settings form comes next." />
      <QueryPanel query={query} />
      {query.data && (
        <div className="grid gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-60 flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-soft" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={`Search ${query.data.length} gateways`}
                aria-label="Search gateways"
                className="h-10 rounded-xl pl-9"
                autoFocus
              />
            </div>
            <div className="flex rounded-xl border border-line bg-surface p-1" role="radiogroup" aria-label="Gateway kind">
              {KINDS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  role="radio"
                  aria-checked={kind === item.value}
                  onClick={() => setKind(item.value)}
                  className={cn(
                    'h-8 rounded-lg px-3 text-meta font-semibold text-ink-muted transition-colors hover:text-ink',
                    kind === item.value && 'bg-brand-soft text-brand-strong',
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {!search && kind === 'all' && (
              <GatewayCard
                to="/admin/sending-servers/create/custom"
                title="Custom HTTP gateway"
                subtitle="Any provider with an HTTP API: set the URL and parameters yourself."
                icon={<Code2 className="size-4" />}
              />
            )}
            {gateways.map((gateway) => (
              <GatewayCard
                key={gateway.key}
                to={`/admin/sending-servers/create/${encodeURIComponent(gateway.key)}`}
                title={gateway.name}
                subtitle={
                  <span className="flex flex-wrap gap-1">
                    {gateway.type === 'smpp' && (
                      <StatusPill tone="neutral" size="sm">
                        SMPP
                      </StatusPill>
                    )}
                    {gateway.features
                      .filter((feature) => feature !== 'schedule')
                      .map((feature) => (
                        <StatusPill key={feature} tone="info" size="sm">
                          {FEATURE_LABELS[feature]}
                        </StatusPill>
                      ))}
                  </span>
                }
              />
            ))}
          </div>
          {gateways.length === 0 && <EmptyState title="No gateway matches. Try another name, or add it as a custom HTTP gateway." />}
        </div>
      )}
    </>
  )
}

function GatewayCard({ to, title, subtitle, icon }: { to: string; title: string; subtitle: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <Link
      to={to}
      className="group glass-panel flex items-center gap-3 rounded-xl px-4 py-3 transition-colors hover:border-brand/40 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
    >
      {icon && <span className="grid size-9 flex-none place-items-center rounded-lg bg-brand-soft text-brand-strong">{icon}</span>}
      <span className="grid min-w-0 flex-1 gap-1">
        <span className="truncate text-body font-bold text-ink">{title}</span>
        <span className="text-meta text-ink-muted">{subtitle}</span>
      </span>
      <ChevronRight className="size-4 flex-none text-ink-soft transition-transform group-hover:translate-x-0.5" />
    </Link>
  )
}
