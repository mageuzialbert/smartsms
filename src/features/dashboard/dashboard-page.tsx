import { useState } from 'react'
import { ArrowRightLeft, Bell, CreditCard, Loader2, Megaphone, MessageSquareText, Send, Users, X, type LucideIcon } from 'lucide-react'
import { useMutation } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'

import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { Button } from '@/components/ui/button'
import { useReplaceSession, useSession } from '@/features/auth/session'
import { api, errorMessage } from '@/lib/api'
import type { Session } from '@/types/api'
import { formatDate, formatNumber, isOpenEnded, plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useCan } from '@/lib/permissions'
import { AdminDashboard } from '@/features/admin/dashboard'
import { useApiAction, useApiGet } from '@/lib/resource'

import type { DashboardData } from './api'
import { DeliveryCard } from './delivery-card'
import { RecentMessagesChart } from './recent-chart'

function greeting(hour: number): string {
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

/** Home (Blade: customer/dashboard): balance, plan, delivery, totals, announcements and the last 30 days' messages. */
export function DashboardPage() {
  const session = useSession()
  const can = useCan()
  const customer = session.active_portal === 'customer'
  const dashboard = useApiGet<DashboardData>(customer ? '/dashboard' : null)
  // Read once when the page opens; the greeting need not change while it is open.
  const [hour] = useState(() => new Date().getHours())

  return (
    <>
      <PageHeader
        eyebrow="Dashboard"
        title={`${greeting(hour)}, ${session.user.first_name}`}
        actions={
          customer && (
            <>
              {can('sms_campaign_builder') && (
                <Button asChild variant="outline">
                  <Link to="/sms/campaign-builder">
                    <Megaphone />
                    Campaign builder
                  </Link>
                </Button>
              )}
              {can('sms_quick_send') && (
                <Button asChild>
                  <Link to="/sms/quick-send">
                    <Send />
                    Quick send
                  </Link>
                </Button>
              )}
            </>
          )
        }
      />
      {!customer && <AdminDashboard />}
      {dashboard.isLoading && <PageSkeleton variant="dashboard" />}
      {dashboard.error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={dashboard.error} onRetry={() => dashboard.refetch()} />
        </div>
      )}
      {dashboard.data && <Dashboard data={dashboard.data} />}
    </>
  )
}

/** A sub-account opens its main account (POST auth/parent); the banner at the top leads back. */
function OpenParentButton({ name }: { name: string }) {
  const replaceSession = useReplaceSession()
  const navigate = useNavigate()
  const open = useMutation({
    mutationFn: async () => (await api.post<Session>('/auth/parent')).data,
    onSuccess: async (next) => {
      await replaceSession(next)
      navigate('/', { replace: true })
    },
    onError: (error) => toast.error(errorMessage(error)),
  })
  return (
    <Button variant="outline" size="sm" disabled={open.isPending} onClick={() => open.mutate()}>
      {open.isPending ? <Loader2 className="animate-spin" /> : <ArrowRightLeft />}
      Work on {name}’s account
    </Button>
  )
}

function Dashboard({ data }: { data: DashboardData }) {
  const session = useSession()
  const can = useCan()
  const units = session.user.sms_unit
  const delivered = data.messages.delivered
  const total = data.messages.total

  return (
    <div className="grid gap-4">
      {data.parent && (
        <div className="glass-panel flex flex-wrap items-center gap-3 rounded-xl p-4">
          <Users className="size-5 text-brand-strong" />
          <p className="flex-1 text-body text-ink">
            This is a sub-account of <strong>{data.parent.name}</strong>. You can also work on the main account, with your own permissions.
          </p>
          <OpenParentButton name={data.parent.name} />
        </div>
      )}

      <Announcements items={data.announcements} />

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="hero-panel grid content-start gap-3 rounded-xl p-5">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-lg bg-white/15 ring-1 ring-white/25 ring-inset">
              <MessageSquareText className="size-5" />
            </span>
            <div>
              <p className="text-meta font-medium text-white/85">SMS balance</p>
              <p className="text-figure font-semibold tabular-nums">
                {units === null ? '—' : units === '-1' ? 'Unlimited' : formatNumber(Number(units))}
                {units !== null && units !== '-1' && <span className="ml-1.5 text-body font-medium text-white/85">units</span>}
              </p>
            </div>
          </div>
          <Button asChild variant="outline" size="sm" className="justify-self-start border-transparent text-ink">
            <Link to="/top-up">Top up</Link>
          </Button>
        </section>

        <section className="tint-panel grid content-start gap-3 rounded-xl p-5">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
              <CreditCard className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="text-meta font-medium text-ink-soft">Current plan</p>
              {data.plan ? (
                <p className="truncate text-title font-semibold text-ink">
                  {data.plan.name} <span className="font-medium text-ink-soft">· {data.plan.price}</span>
                </p>
              ) : (
                <p className="text-title font-semibold text-destructive">No active plan</p>
              )}
            </div>
          </div>
          {data.plan?.ends_at && (
            <p className="text-meta text-ink-muted">
              {isOpenEnded(data.plan.ends_at) ? 'No end date.' : `Current period ends ${formatDate(data.plan.ends_at)}.`}
            </p>
          )}
          {data.invoices.unpaid > 0 && (
            <Link to="/invoices" className="text-meta font-medium text-warning hover:underline">
              {plural(data.invoices.unpaid, 'unpaid invoice')} to settle
            </Link>
          )}
          {data.invoices.awaiting > 0 && (
            <Link to="/invoices?status=pending" className="text-meta font-medium text-ink-muted hover:text-ink hover:underline">
              {plural(data.invoices.awaiting, 'payment')} you made, waiting for approval
            </Link>
          )}
          <Button asChild variant="outline" size="sm" className="justify-self-start">
            <Link to="/subscriptions">{data.plan ? 'Manage plan' : 'See plans'}</Link>
          </Button>
        </section>

        <DeliveryCard
          title="Delivery, all time"
          delivered={delivered}
          inTransit={data.messages.enroute + data.messages.accepted}
          notDelivered={total - delivered - data.messages.enroute - data.messages.accepted}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <StatPanel
          title="Sending"
          icon={Send}
          stats={[
            can('view_reports') && { label: 'Delivered', value: delivered, of: total, to: '/reports/all?status=Delivered', tone: 'bg-success' },
            can('view_reports') && { label: 'Failed', value: data.messages.failed, of: total, to: '/reports/all?status=failed', tone: 'bg-destructive' },
            can('view_reports') && { label: 'Campaigns running', value: data.campaigns.running, of: data.campaigns.total, to: '/reports/campaigns', tone: 'bg-brand' },
            can('sms_template') && { label: 'Templates', value: data.templates, to: '/templates', tone: 'bg-kpi-2' },
          ]}
        />
        <StatPanel
          title="Audience"
          icon={Users}
          stats={[
            can('view_contact_group') && { label: 'Contact groups', value: data.groups, to: '/contacts', tone: 'bg-kpi-2' },
            can('view_contact_group') && {
              label: 'Contacts',
              value: data.contacts,
              to: '/contacts',
              tone: 'bg-brand',
              note: data.contacts_new > 0 ? `+${formatNumber(data.contacts_new)} in 30 days` : undefined,
            },
            can('view_blacklist') && { label: 'Blacklisted', value: data.blacklist, to: '/blacklists', tone: 'bg-ink-soft' },
          ]}
        />
      </div>

      <RecentMessagesChart recent={data.recent} />
    </div>
  )
}

/** `tone` is the colour of the tile's marker (a background class). */
type Stat = { label: string; value: number; of?: number; to: string; note?: string; tone: string }

const COLUMNS = ['', 'sm:grid-cols-1', 'sm:grid-cols-2', 'sm:grid-cols-3', 'sm:grid-cols-4']

/** A titled group of figures that each open their list; the ones the user may not see are left out (false). */
function StatPanel({ title, icon: Icon, stats }: { title: string; icon: LucideIcon; stats: (Stat | false)[] }) {
  const shown = stats.filter((stat): stat is Stat => stat !== false)
  if (shown.length === 0) return null
  return (
    <section className="glass-panel rounded-xl p-5" aria-label={title}>
      <h2 className="flex items-center gap-2 text-meta font-semibold tracking-wide text-ink-soft uppercase">
        <span className="flex size-7 items-center justify-center rounded-md bg-brand-soft text-brand-strong">
          <Icon className="size-4" aria-hidden />
        </span>
        {title}
      </h2>
      <div className={`mt-3 grid grid-cols-2 gap-3 ${COLUMNS[shown.length] ?? 'sm:grid-cols-4'}`}>
        {shown.map((stat) => (
          <Link
            key={stat.label}
            to={stat.to}
            className="grid content-start gap-0.5 rounded-lg border border-transparent bg-brand-50 p-3 transition-colors hover:border-brand-200 hover:bg-brand-100 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <span className="flex items-center gap-1.5 text-meta font-medium text-ink-muted">
              <span aria-hidden className={`size-2 shrink-0 rounded-full ${stat.tone}`} />
              {stat.label}
            </span>
            <span className="text-figure font-extrabold text-ink tabular-nums">{formatNumber(stat.value)}</span>
            {(stat.of !== undefined || stat.note) && (
              <span className="text-meta text-ink-soft tabular-nums">{stat.of !== undefined ? `of ${formatNumber(stat.of)}` : stat.note}</span>
            )}
          </Link>
        ))}
      </div>
    </section>
  )
}

function Announcements({ items }: { items: DashboardData['announcements'] }) {
  const readAll = useApiAction(() => ['post', '/announcements/read-all'], ['dashboard', 'announcements'])
  if (items.length === 0) return null
  return (
    <section className="glass-panel rounded-xl p-5" aria-labelledby="announcements-heading">
      <div className="mb-2 flex items-center gap-2">
        <Bell className="size-4 text-brand-strong" />
        <h2 id="announcements-heading" className="flex-1 text-title font-semibold text-ink">
          Announcements
        </h2>
        <Button variant="ghost" size="sm" disabled={readAll.isPending} onClick={() => readAll.mutate(undefined, toastHandlers())}>
          <X />
          Mark all as read
        </Button>
      </div>
      <ul className="grid gap-1">
        {items.map((item) => (
          <li key={item.uid} className="flex items-baseline gap-3">
            <Link to={`/announcements/${item.uid}`} className="min-w-0 flex-1 truncate text-body font-medium text-ink hover:underline">
              {item.title}
            </Link>
            <span className="text-meta text-ink-muted">{formatDate(item.created_at)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
