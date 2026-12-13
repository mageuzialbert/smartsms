import { Check, Loader2 } from 'lucide-react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'

import { ErrorState, SectionLoader } from '@/components/states'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { errorMessage } from '@/lib/api'
import { useApiAction, useApiGet } from '@/lib/resource'
import { cn } from '@/lib/utils'

import { checkoutPath, planFeatures, type PlanSummary } from './api'

/** The plans a customer can buy; paid ones open the checkout, a free one is taken at once. */
export function PlanCards() {
  const plans = useApiGet<PlanSummary[]>('/billing/plans')
  const navigate = useNavigate()
  const takeFree = useApiAction((uid: string) => ['post', `/checkout/plan/${uid}/free`], ['billing', 'session', 'dashboard'])

  if (plans.isLoading) return <SectionLoader className="py-20" />
  if (plans.error)
    return (
      <div className="glass-panel rounded-xl">
        <ErrorState error={plans.error} onRetry={() => plans.refetch()} />
      </div>
    )
  if (!plans.data?.length) return <p className="glass-panel rounded-xl p-6 text-body text-ink-muted">No plan is offered at the moment.</p>

  const choose = (plan: PlanSummary) => {
    if (plan.price > 0) {
      navigate(checkoutPath('plan', plan.uid))
      return
    }
    takeFree.mutate(plan.uid, {
      onSuccess: (result) => {
        toast.success(result.message)
        navigate('/subscriptions')
      },
      onError: (error) => toast.error(errorMessage(error)),
    })
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {plans.data.map((plan) => (
        <article
          key={plan.uid}
          className={cn('glass-panel flex flex-col rounded-xl p-5', plan.is_popular && 'ring-2 ring-brand-500/60', plan.is_current && 'ring-2 ring-primary')}
        >
          <header className="flex items-start justify-between gap-3">
            <h2 className="text-title font-extrabold text-ink">{plan.name}</h2>
            {plan.is_current ? (
              <StatusPill tone="success">Current</StatusPill>
            ) : (
              plan.is_popular && <StatusPill tone="brand">Popular</StatusPill>
            )}
          </header>
          <p className="mt-3 flex items-baseline gap-1.5">
            <span className="text-heading font-extrabold text-ink tabular-nums">{plan.price_label}</span>
            {plan.price > 0 && <span className="text-body text-ink-muted">/ {plan.period}</span>}
          </p>
          {plan.description && <p className="mt-2 text-body text-ink-muted">{plan.description}</p>}
          <ul className="mt-4 grid flex-1 gap-2 text-body text-ink">
            {planFeatures(plan).map((feature) => (
              <li key={feature} className="flex items-start gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden />
                {feature}
              </li>
            ))}
          </ul>
          <Button
            className="mt-5 w-full"
            variant={plan.is_current ? 'outline' : 'default'}
            disabled={takeFree.isPending}
            onClick={() => choose(plan)}
          >
            {takeFree.isPending && takeFree.variables === plan.uid && <Loader2 className="animate-spin" />}
            {plan.is_current ? 'Buy again' : plan.price > 0 ? 'Choose plan' : 'Start free'}
          </Button>
        </article>
      ))}
    </div>
  )
}
