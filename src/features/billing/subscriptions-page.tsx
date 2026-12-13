import { useState } from 'react'
import { ArrowUpRight, Bell, RefreshCw } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { Link } from 'react-router'
import { toast } from 'sonner'

import { ConfirmButton } from '@/components/confirm-button'
import { FormAlert, FormGrid, FormSection, SelectField, SwitchField, TextField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { PageHeader } from '@/components/page-header'
import { PageTabs } from '@/components/page-tabs'
import { ErrorState, PageSkeleton } from '@/components/states'
import { StatusPill } from '@/components/status-pill'
import { CELL_MUTED } from '@/components/table-cells'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDate, formatDateTime, isOpenEnded } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useApiAction, useApiGet } from '@/lib/resource'

import { checkoutPath, NOTIFY_OPTIONS, planFeatures, SUBSCRIPTION_STATUS, type BillingPreferences, type Subscription } from './api'
import { PlanCards } from './plan-cards'

/** /subscriptions: the customer's plan, reminders and history; the plan picker when there is none (Blade: customer/Accounts/index, billing tab). */
export function SubscriptionsPage() {
  const billing = useApiGet<{ subscription: Subscription | null }>('/billing')
  const subscription = billing.data?.subscription

  return (
    <>
      <PageHeader
        eyebrow="Billing"
        title={subscription ? 'Your plan' : 'Choose a plan'}
        actions={
          subscription && (
            <Button asChild variant="outline">
              <Link to="/subscriptions/change-plan">Change plan</Link>
            </Button>
          )
        }
      />
      {billing.isLoading && <PageSkeleton />}
      {billing.error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={billing.error} onRetry={() => billing.refetch()} />
        </div>
      )}
      {billing.data && !subscription && <PlanCards />}
      {subscription && <CurrentPlan subscription={subscription} />}
    </>
  )
}

/** /subscriptions/change-plan */
export function ChangePlanPage() {
  return (
    <>
      <PageHeader eyebrow="Billing" title="Change plan" />
      <PlanCards />
    </>
  )
}

function CurrentPlan({ subscription }: { subscription: Subscription }) {
  const { plan } = subscription
  const status = SUBSCRIPTION_STATUS[subscription.status] ?? { label: subscription.status, tone: 'neutral' as const }
  const cancel = useApiAction(() => ['post', '/billing/cancel'], ['billing', 'session', 'dashboard'])

  return (
    <div className="grid gap-4">
      <section className="glass-panel grid gap-5 rounded-xl p-5 md:grid-cols-[1fr_auto] md:p-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-heading font-extrabold text-ink">{plan.name}</h2>
            <StatusPill tone={status.tone}>{status.label}</StatusPill>
          </div>
          <p className="mt-1 text-body text-ink-muted">
            {plan.price_label}
            {plan.price > 0 && ` / ${plan.period}`}
            {subscription.ends_at &&
              (isOpenEnded(subscription.ends_at)
                ? ' · No end date'
                : ` · ${subscription.active ? 'Renews or ends' : 'Ended'} ${formatDate(subscription.ends_at)}`)}
          </p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {planFeatures(plan).map((feature) => (
              <li key={feature} className="rounded-full border border-line bg-card px-3 py-1 text-meta font-medium text-ink-muted">
                {feature}
              </li>
            ))}
          </ul>
          {subscription.status === 'new' && (
            <p className="mt-4 text-body text-ink-muted">
              This plan is waiting for payment.{' '}
              <Link to={checkoutPath('plan', plan.uid)} className="font-semibold text-ink underline">
                Pay now
              </Link>
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-start gap-2 md:flex-col md:items-stretch">
          {subscription.can_renew && (
            <Button asChild>
              <Link to={checkoutPath('renew', subscription.uid)}>
                <RefreshCw />
                Renew now
              </Link>
            </Button>
          )}
          <Button asChild variant="outline">
            <Link to="/top-up">
              <ArrowUpRight />
              Top up units
            </Link>
          </Button>
          {subscription.can_cancel && (
            <ConfirmButton
              title={`Cancel ${plan.name}?`}
              description="The plan ends now. You can no longer send messages until you choose a plan again."
              confirmLabel="Cancel plan"
              pending={cancel.isPending}
              onConfirm={(close) => cancel.mutate(undefined, toastHandlers(close))}
            >
              Cancel plan
            </ConfirmButton>
          )}
        </div>
      </section>

      <PageTabs
        tabs={[
          { value: 'reminders', label: 'Reminders', content: <PreferencesForm preferences={subscription.preferences} /> },
          { value: 'payments', label: 'Payments', content: <Transactions subscription={subscription} /> },
          { value: 'history', label: 'History', content: <Logs subscription={subscription} /> },
        ]}
      />
    </div>
  )
}

function PreferencesForm({ preferences }: { preferences: BillingPreferences }) {
  const [formError, setFormError] = useState<string | null>(null)
  const save = useApiAction((body: BillingPreferences) => ['put', '/billing/preferences', body], ['billing'])
  const form = useForm<BillingPreferences>({ defaultValues: preferences })
  const [creditWarning, subscriptionWarning] = useWatch({ control: form.control, name: ['credit_warning', 'subscription_warning'] })

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    save.mutate(values, {
      onSuccess: (result) => {
        toast.success(result.message)
        form.reset(values)
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <FormAlert message={formError} />
      <FormSection title="Reminders" icon={Bell} description="Get a message before your units run out or your plan ends.">
        <div className="grid gap-6">
          <div className="grid gap-4">
            <SwitchField control={form.control} name="credit_warning" label="Warn me when units run low" />
            {creditWarning && (
              <FormGrid columns={2}>
                <TextField control={form.control} name="credit" label="When units fall below" inputMode="numeric" required />
                <SelectField control={form.control} name="credit_notify" label="Tell me by" options={NOTIFY_OPTIONS} required />
              </FormGrid>
            )}
          </div>
          <div className="grid gap-4">
            <SwitchField control={form.control} name="subscription_warning" label="Remind me before the plan ends" />
            {subscriptionWarning && (
              <FormGrid columns={2}>
                <TextField control={form.control} name="end_period_last_days" label="Days before the end" inputMode="numeric" required />
                <SelectField control={form.control} name="subscription_notify" label="Tell me by" options={NOTIFY_OPTIONS} required />
              </FormGrid>
            )}
          </div>
        </div>
        <div className="mt-6 flex justify-end">
          <Button type="submit" disabled={save.isPending || !form.formState.isDirty}>
            Save reminders
          </Button>
        </div>
      </FormSection>
    </form>
  )
}

function Transactions({ subscription }: { subscription: Subscription }) {
  if (!subscription.transactions.length) return <p className="glass-panel rounded-xl p-6 text-body text-ink-muted">No payment yet.</p>
  return (
    <div className="glass-panel overflow-x-auto rounded-xl">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Payment</TableHead>
            <TableHead className="text-right">Amount</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {subscription.transactions.map((item) => (
            <TableRow key={item.uid}>
              <TableCell className={CELL_MUTED}>{formatDate(item.created_at)}</TableCell>
              <TableCell>
                <p className="font-semibold text-ink">{item.title}</p>
                {item.description && <p className={CELL_MUTED}>{item.description}</p>}
              </TableCell>
              <TableCell className="text-right tabular-nums">{item.amount}</TableCell>
              <TableCell>
                <StatusPill tone={item.status === 'success' ? 'success' : item.status === 'failed' ? 'danger' : 'neutral'}>
                  {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
                </StatusPill>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function Logs({ subscription }: { subscription: Subscription }) {
  if (!subscription.logs.length) return <p className="glass-panel rounded-xl p-6 text-body text-ink-muted">Nothing has happened to this plan yet.</p>
  return (
    <ol className="glass-panel divide-y divide-line rounded-xl">
      {subscription.logs.map((log, index) => (
        <li key={index} className="flex flex-col gap-0.5 px-5 py-3 sm:flex-row sm:items-baseline sm:gap-4">
          <span className="w-40 shrink-0 text-meta text-ink-soft">{formatDateTime(log.created_at)}</span>
          <span className="text-body text-ink">{log.message}</span>
        </li>
      ))}
    </ol>
  )
}
