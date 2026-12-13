import { useMemo, type ReactNode } from 'react'
import { AlertTriangle, BadgeCheck, BatteryLow, Inbox, Send, TrendingUp, Wallet, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'

import { ErrorState, PageSkeleton } from '@/components/states'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { describeChange } from '@/features/dashboard/api'
import { DeliveryCard } from '@/features/dashboard/delivery-card'
import { RecentMessagesChart, TrendNote } from '@/features/dashboard/recent-chart'
import { formatDate, formatNumber, plural } from '@/lib/format'
import { useCan } from '@/lib/permissions'
import { useApiGet } from '@/lib/resource'

import { formatPrice, growthSeries, revenueSeries, type AdminDashboardData, type CustomerUsage, type WaitingPayment } from './api'

const revenueConfig = { amount: { label: 'Paid', color: 'var(--chart-1)' } } satisfies ChartConfig
const growthConfig = { customers: { label: 'New customers', color: 'var(--chart-1)' } } satisfies ChartConfig

/** The admin home (Blade: admin/dashboard): what waits for an admin, platform totals, payments, sign-ups, delivery, customers' usage and the last 30 days' messages. */
export function AdminDashboard() {
  const dashboard = useApiGet<AdminDashboardData>('/admin/dashboard')

  if (dashboard.isLoading) return <PageSkeleton variant="dashboard" />
  if (dashboard.error || !dashboard.data) {
    return (
      <div className="glass-panel rounded-xl">
        <ErrorState error={dashboard.error} onRetry={() => dashboard.refetch()} />
      </div>
    )
  }
  return <Dashboard data={dashboard.data} />
}

function Dashboard({ data }: { data: AdminDashboardData }) {
  const can = useCan()
  const { counts } = data

  return (
    <div className="grid gap-4">
      {!data.cron_ok && (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-warning/25 bg-warning-soft p-4">
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-warning" />
          <div className="text-body text-ink">
            <p className="font-semibold">The scheduled task (cron job) has not run yet.</p>
            <p className="text-ink-muted">
              Scheduled campaigns, renewals and reports need it. Add the cron command from Settings › Background jobs on the server.
            </p>
          </div>
        </div>
      )}

      <WaitingPanel waiting={data.waiting} />

      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <Tile label="Customers" value={counts.customers.active} of={counts.customers.total} note="active" to={can('view customer') ? '/admin/customers' : undefined} />
        <Tile
          label="Subscriptions"
          value={counts.subscriptions.active}
          of={counts.subscriptions.total}
          note="active"
          to={can('view subscription') ? '/admin/subscriptions' : undefined}
        />
        <Tile label="Plans" value={counts.plans.active} of={counts.plans.total} note="on sale" to={can('manage plans') ? '/admin/plans' : undefined} />
        <Tile
          label="Sending servers"
          value={counts.servers.active}
          of={counts.servers.total}
          note="on"
          to={can('view sending_servers') ? '/admin/sending-servers' : undefined}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <RevenuePanel data={data} />
        <GrowthChart data={data} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <DeliveryCard
          title="Delivery, all customers, all time"
          delivered={data.delivery.delivered}
          inTransit={data.delivery.in_transit}
          notDelivered={data.delivery.other}
        />
        <MessagesCard data={data} />

        <section className="glass-panel rounded-xl p-5" aria-labelledby="senderids-heading">
          <div className="mb-2 flex items-center gap-2">
            <BadgeCheck className="size-4 text-brand-strong" />
            <h2 id="senderids-heading" className="flex-1 text-title font-semibold text-ink">
              Sender IDs to review
            </h2>
            {can('view sender_id') && (
              <Link to="/admin/senderid?status=pending" className="text-meta font-medium text-ink-muted hover:text-ink hover:underline">
                See all
              </Link>
            )}
          </div>
          {data.sender_ids.length === 0 ? (
            <p className="py-6 text-center text-body text-ink-muted">Nothing to review.</p>
          ) : (
            <ul className="divide-y divide-line">
              {data.sender_ids.map((item) => (
                <li key={item.uid} className="flex items-baseline gap-3 py-2">
                  <span className="min-w-0 flex-1 truncate text-body font-semibold text-ink">{item.sender_id}</span>
                  {item.customer && (
                    <Link to={`/admin/customers/${item.customer.uid}/show`} className="truncate text-meta text-ink-muted hover:text-ink hover:underline">
                      {item.customer.name}
                    </Link>
                  )}
                  <span className="shrink-0 text-meta text-ink-soft">{formatDate(item.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <UsagePanel
          id="top-heading"
          title="Busiest customers, last 30 days"
          icon={TrendingUp}
          rows={data.usage.top}
          empty="No customer sent anything in the last 30 days."
          detail={(row) => `${plural(row.messages, 'message')} · ${formatNumber(row.used)} units`}
        />
        <UsagePanel
          id="low-heading"
          title="Running low on units"
          icon={BatteryLow}
          rows={data.usage.low}
          empty="Every active customer has units for 30 more days at their current pace."
          detail={(row) => (row.days_left === 0 ? 'Out of units' : `About ${plural(row.days_left ?? 0, 'day')} left`)}
          warn
        />
      </div>

      <RecentMessagesChart recent={data.recent} />
    </div>
  )
}

const PAYMENT_LABELS: Record<WaitingPayment, [string, string]> = {
  top_up: ['top-up', 'top-ups'],
  subscription: ['plan payment', 'plan payments'],
  sender_id: ['sender ID payment', 'sender ID payments'],
  number: ['number payment', 'number payments'],
  keyword: ['keyword payment', 'keyword payments'],
}

/** Offline payments to approve and sender IDs to review; hidden when nothing waits. */
function WaitingPanel({ waiting }: { waiting: AdminDashboardData['waiting'] }) {
  const can = useCan()
  const payments = (Object.entries(waiting.payments) as [WaitingPayment, number][]).filter(([, count]) => count > 0)
  if (payments.length === 0 && waiting.sender_ids === 0) return null

  const items: { key: string; text: string; to?: string }[] = [
    ...payments.map(([kind, count]) => ({
      key: kind,
      text: `${plural(count, ...PAYMENT_LABELS[kind])} to approve`,
      to: can('view invoices') ? '/admin/invoices?status=pending' : undefined,
    })),
    ...(waiting.sender_ids > 0
      ? [{ key: 'sender_ids', text: `${plural(waiting.sender_ids, 'sender ID')} to review`, to: can('view sender_id') ? '/admin/senderid?status=pending' : undefined }]
      : []),
  ]

  return (
    <section className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3" aria-labelledby="waiting-heading">
      <h2 id="waiting-heading" className="flex items-center gap-2 text-body font-semibold text-ink">
        <Inbox className="size-4 text-brand-strong" aria-hidden />
        Waiting for you
      </h2>
      <ul className="flex flex-wrap gap-2">
        {items.map((item) => (
          <li key={item.key}>
            {item.to ? (
              <Link
                to={item.to}
                className="inline-flex rounded-full border border-brand-200 bg-surface px-3 py-1 text-meta font-semibold text-brand-strong transition-colors hover:border-brand-400 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {item.text}
              </Link>
            ) : (
              <span className="inline-flex rounded-full border border-brand-200 bg-surface px-3 py-1 text-meta font-semibold text-ink">{item.text}</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Messages customers sent in the last 30 days, and how many went through the API. */
function MessagesCard({ data }: { data: AdminDashboardData }) {
  let sent = 0
  let api = 0
  let received = 0
  for (const row of data.recent.daily) {
    if (row.direction === 'incoming') received += row.count
    else sent += row.count
    if (row.direction === 'api') api += row.count
  }
  return (
    <section className="glass-panel grid content-start gap-3 rounded-xl p-5" aria-labelledby="messages-heading">
      <h2 id="messages-heading" className="flex items-center gap-2 text-meta font-medium text-ink-soft">
        <Send className="size-4" aria-hidden />
        Sent in the last 30 days
      </h2>
      <p className="text-figure font-semibold text-ink tabular-nums">{formatNumber(sent)}</p>
      {sent > 0 && (
        <>
          <div className="h-2 overflow-hidden rounded-full bg-ink-muted/10" role="img" aria-label={`${formatNumber(api)} of ${formatNumber(sent)} sent through the API`}>
            <div className="h-2 rounded-full bg-[var(--chart-2)]" style={{ width: `${(api / sent) * 100}%` }} />
          </div>
          <p className="text-meta text-ink-muted tabular-nums">
            <strong className="font-semibold text-ink">{Math.round((api / sent) * 100)}%</strong> through the API · {formatNumber(sent - api)} from the app
          </p>
        </>
      )}
      <p className="text-meta text-ink-muted tabular-nums">{plural(received, 'message')} received</p>
    </section>
  )
}

function UsagePanel({
  id,
  title,
  icon: Icon,
  rows,
  empty,
  detail,
  warn,
}: {
  id: string
  title: string
  icon: LucideIcon
  rows: CustomerUsage[]
  empty: string
  detail: (row: CustomerUsage) => string
  warn?: boolean
}) {
  const can = useCan()
  return (
    <section className="glass-panel rounded-xl p-5" aria-labelledby={id}>
      <h2 id={id} className="mb-2 flex items-center gap-2 text-title font-semibold text-ink">
        <Icon className={`size-4 ${warn && rows.length > 0 ? 'text-warning' : 'text-brand-strong'}`} aria-hidden />
        {title}
      </h2>
      {rows.length === 0 ? (
        <p className="py-6 text-center text-body text-ink-muted">{empty}</p>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((row) => (
            <li key={row.uid} className="flex items-baseline gap-3 py-2">
              {can('view customer') ? (
                <Link to={`/admin/customers/${row.uid}/show`} className="min-w-0 flex-1 truncate text-body font-medium text-ink hover:underline">
                  {row.name}
                </Link>
              ) : (
                <span className="min-w-0 flex-1 truncate text-body font-medium text-ink">{row.name}</span>
              )}
              <span className={`shrink-0 text-meta tabular-nums ${warn ? 'font-semibold text-warning' : 'text-ink-muted'}`}>{detail(row)}</span>
              <span className="w-28 shrink-0 text-right text-meta text-ink-soft tabular-nums">{unitsLeft(row.units)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function unitsLeft(units: number | null): string {
  if (units === null) return '—'
  if (units === -1) return 'Unlimited'
  return `${formatNumber(units)} left`
}

function Tile({ label, value, of, note, to }: { label: string; value: number; of: number; note: string; to?: string }) {
  const body = (
    <>
      <span className="text-meta font-semibold text-ink-muted">{label}</span>
      <span className="text-figure font-extrabold text-ink tabular-nums">
        {formatNumber(value)}
        <span className="ml-1 text-body font-medium text-ink-soft">
          {note} / {formatNumber(of)}
        </span>
      </span>
    </>
  )
  const classes = 'glass-panel grid gap-0.5 rounded-xl px-4 py-3'
  if (!to) return <div className={classes}>{body}</div>
  return (
    <Link to={to} className={`${classes} transition-colors hover:border-input focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none`}>
      {body}
    </Link>
  )
}

/** Paid invoices over the last 30 days against the 30 days before, a small trend line and the latest payments. */
function RevenuePanel({ data }: { data: AdminDashboardData }) {
  const can = useCan()
  const { revenue, revenue_format: format } = data
  const series = useMemo(() => revenueSeries(revenue, data.recent.to), [revenue, data.recent.to])
  const change = describeChange(revenue.total, revenue.previous)
  return (
    <section className="glass-panel grid content-start gap-4 rounded-xl p-5" aria-labelledby="revenue-heading">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 id="revenue-heading" className="text-title font-semibold text-ink">
            Paid in the last 30 days
          </h2>
          <p className="mt-1 text-figure font-extrabold text-ink tabular-nums">{formatPrice(format, revenue.total)}</p>
          <p className="text-meta text-ink-muted">
            {change ? (
              <TrendNote trend={change.trend} good="up">
                {change.label}
              </TrendNote>
            ) : (
              'Nothing paid in the 30 days before to compare with.'
            )}
          </p>
        </div>
        {revenue.total > 0 && (
          <ChartContainer config={revenueConfig} className="aspect-auto h-16 w-40 shrink-0" aria-hidden>
            <AreaChart data={series} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
              <Area dataKey="amount" type="monotone" stroke="var(--color-amount)" strokeWidth={2} fill="var(--color-amount)" fillOpacity={0.12} isAnimationActive={false} />
            </AreaChart>
          </ChartContainer>
        )}
      </div>
      <div>
        <div className="mb-1 flex items-center gap-2">
          <Wallet className="size-4 text-ink-soft" aria-hidden />
          <h3 className="flex-1 text-meta font-semibold tracking-wide text-ink-soft uppercase">Latest payments</h3>
          {can('view invoices') && (
            <Link to="/admin/invoices" className="text-meta font-medium text-ink-muted hover:text-ink hover:underline">
              See all
            </Link>
          )}
        </div>
        {data.payments.length === 0 ? (
          <p className="py-4 text-center text-body text-ink-muted">No payment yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {data.payments.map((payment) => (
              <li key={payment.uid} className="flex items-baseline gap-3 py-2">
                {can('view invoices') ? (
                  <Link to={`/admin/invoices/${payment.uid}/view`} className="min-w-0 flex-1 truncate text-body font-medium text-ink hover:underline">
                    {payment.customer ?? 'Deleted customer'}
                  </Link>
                ) : (
                  <span className="min-w-0 flex-1 truncate text-body font-medium text-ink">{payment.customer ?? 'Deleted customer'}</span>
                )}
                <span className="shrink-0 text-body font-semibold text-ink tabular-nums">{payment.amount}</span>
                <span className="w-24 shrink-0 text-right text-meta text-ink-soft">{formatDate(payment.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

function GrowthChart({ data }: { data: AdminDashboardData }) {
  const series = useMemo(() => growthSeries(data.growth), [data.growth])
  const total = series.reduce((sum, row) => sum + row.customers, 0)
  return (
    <ChartPanel id="growth-heading" title="New customers, last 12 months" summary={`${formatNumber(total)} in all`}>
      {total === 0 ? (
        <Empty>No new customer in the last 12 months.</Empty>
      ) : (
        <ChartContainer config={growthConfig} className="mt-4 aspect-auto h-56 w-full">
          <BarChart data={series} margin={{ left: 0, right: 8, top: 8 }} barCategoryGap={6}>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis dataKey="month" tickLine={false} axisLine={false} />
            <YAxis tickLine={false} axisLine={false} width={32} allowDecimals={false} />
            <ChartTooltip cursor={{ fillOpacity: 0.4 }} content={<ChartTooltipContent labelFormatter={(_, payload) => payload?.[0]?.payload?.label ?? ''} />} />
            <Bar dataKey="customers" fill="var(--color-customers)" radius={[4, 4, 0, 0]} maxBarSize={36} />
          </BarChart>
        </ChartContainer>
      )}
    </ChartPanel>
  )
}

function ChartPanel({ id, title, summary, children }: { id: string; title: string; summary: string; children: ReactNode }) {
  return (
    <section className="glass-panel rounded-xl p-5" aria-labelledby={id}>
      <h2 id={id} className="text-title font-semibold text-ink">
        {title}
      </h2>
      <p className="text-meta text-ink-muted tabular-nums">{summary}</p>
      {children}
    </section>
  )
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="py-12 text-center text-body text-ink-muted">{children}</p>
}
