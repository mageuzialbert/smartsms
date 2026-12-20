import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'

import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { Button } from '@/components/ui/button'
import { errorMessage } from '@/lib/api'
import { useApiAction, useApiGet } from '@/lib/resource'

import { type Checkout, type CheckoutKind } from './api'
import { MobilePayment } from './mobile-payment'

type ItemKind = Exclude<CheckoutKind, 'top-up'>

const HEADINGS: Record<ItemKind, string> = {
  plan: 'Buy plan',
  renew: 'Renew plan',
  senderid: 'Pay for sender ID',
  number: 'Buy number',
  keyword: 'Buy keyword',
}

/**
 * Checkout for a plan, a renewal, a sender ID, a number or a keyword: the
 * order, tax and total, then mobile-money payment through iPAB Pay (the
 * top-up has its own one-page form). A free item is confirmed instead.
 */
export function CheckoutPage({ kind }: { kind: ItemKind }) {
  const { uid } = useParams()
  const checkout = useApiGet<Checkout>(`/checkout/${kind}/${uid}`, undefined, { staleTime: 0 })

  return (
    <>
      <PageHeader eyebrow="Billing" title={HEADINGS[kind]} />
      {checkout.isLoading && <PageSkeleton />}
      {checkout.error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={checkout.error} onRetry={() => checkout.refetch()} />
        </div>
      )}
      {checkout.data &&
        (checkout.data.free ? (
          <FreeCheckout checkout={checkout.data} uid={uid!} />
        ) : (
          <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
            <div className="min-w-0">
              <MobilePayment options={checkout.data} path={`/checkout/${kind}/${uid}/pay`} totalLabel={checkout.data.total_label} back={checkout.data.back} />
            </div>
            <OrderSummary checkout={checkout.data} />
          </div>
        ))}
    </>
  )
}

function OrderSummary({ checkout }: { checkout: Checkout }) {
  return (
    <aside className="glass-panel h-fit rounded-xl p-5 lg:sticky lg:top-[calc(var(--shell-top)+1rem)]">
      <h2 className="text-title font-extrabold text-ink">Order</h2>
      <p className="mt-3 text-emphasis font-bold break-words text-ink">{checkout.title}</p>
      <p className="text-body text-ink-muted">{checkout.description}</p>
      {checkout.period && <p className="mt-1 text-meta text-ink-soft">Billed every {checkout.period}</p>}
      <dl className="mt-4 grid gap-2 border-t border-line pt-4 text-body">
        <div className="flex justify-between gap-3">
          <dt className="text-ink-muted">Price</dt>
          <dd className="tabular-nums text-ink">{checkout.amount_label}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-ink-muted">Tax{checkout.tax_rate > 0 && ` (${checkout.tax_rate}%)`}</dt>
          <dd className="tabular-nums text-ink">{checkout.tax_label}</dd>
        </div>
        <div className="flex justify-between gap-3 border-t border-line pt-2 text-emphasis font-extrabold">
          <dt className="text-ink">Total</dt>
          <dd className="tabular-nums text-ink">{checkout.total_label}</dd>
        </div>
      </dl>
    </aside>
  )
}

function FreeCheckout({ checkout, uid }: { checkout: Checkout; uid: string }) {
  const navigate = useNavigate()
  const kind = checkout.kind
  const take = useApiAction(() => ['post', `/checkout/${kind}/${uid}/free`], ['billing', 'numbers', 'keywords', 'session', 'dashboard'])
  const canTake = kind === 'plan' || kind === 'number' || kind === 'keyword'
  const done = kind === 'plan' ? '/subscriptions' : kind === 'number' ? '/numbers' : '/keywords'

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
      <section className="glass-panel rounded-xl p-5 md:p-6">
        <h2 className="text-title font-extrabold text-ink">This one is free</h2>
        <p className="mt-1 text-body text-ink-muted">No payment is needed. Confirm to add it to your account.</p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button asChild variant="ghost">
            <Link to={checkout.back}>Cancel</Link>
          </Button>
          <Button
            disabled={!canTake || take.isPending}
            onClick={() =>
              take.mutate(undefined, {
                onSuccess: (result) => {
                  toast.success(result.message)
                  navigate(done)
                },
                onError: (error) => toast.error(errorMessage(error)),
              })
            }
          >
            {take.isPending && <Loader2 className="animate-spin" />}
            Confirm
          </Button>
        </div>
      </section>
      <OrderSummary checkout={checkout} />
    </div>
  )
}
