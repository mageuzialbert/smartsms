import { useState } from 'react'
import { CreditCard, Loader2, Lock, UserRound } from 'lucide-react'
import { Controller, useForm } from 'react-hook-form'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { toast } from 'sonner'

import { ComboboxField, FormAlert, FormGrid, FormSection, TextField } from '@/components/form/form-kit'
import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { classicUrl, useSession } from '@/features/auth/session'
import { errorMessage } from '@/lib/api'
import { useApiAction, useApiGet } from '@/lib/resource'
import { cn } from '@/lib/utils'

import { paymentFields, submitClassicForm, type BillingDetails, type Checkout, type CheckoutKind } from './api'

const HEADINGS: Record<CheckoutKind, string> = {
  plan: 'Buy plan',
  renew: 'Renew plan',
  'top-up': 'Top up',
  senderid: 'Pay for sender ID',
  number: 'Buy number',
  keyword: 'Buy keyword',
}

type Values = BillingDetails & { payment_methods: string }

/**
 * Checkout for a plan, a renewal, a top-up, a sender ID, a number or a
 * keyword: the order, tax and total, the billing details and the gateway.
 * "Pay" posts a normal form to the classic payment endpoint, which hands
 * over to the gateway (Blade: Accounts/purchase, renew, checkout_top_up and
 * the …/pay pages).
 */
export function CheckoutPage({ kind }: { kind: CheckoutKind }) {
  const { uid } = useParams()
  const [params] = useSearchParams()
  const amount = params.get('amount')
  const path = kind === 'top-up' ? '/checkout/top-up' : `/checkout/${kind}/${uid}`
  const checkout = useApiGet<Checkout>(kind === 'top-up' && !amount ? null : path, kind === 'top-up' ? { amount } : undefined, { staleTime: 0 })

  return (
    <>
      <PageHeader eyebrow="Billing" title={HEADINGS[kind]} />
      {kind === 'top-up' && !amount && (
        <Alert className="rounded-xl">
          <AlertDescription>
            Choose an amount first.{' '}
            <Link to="/top-up" className="font-semibold underline">
              Top up
            </Link>
          </AlertDescription>
        </Alert>
      )}
      {checkout.isLoading && <PageSkeleton />}
      {checkout.error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={checkout.error} onRetry={() => checkout.refetch()} />
        </div>
      )}
      {checkout.data && (checkout.data.free ? <FreeCheckout checkout={checkout.data} uid={uid!} /> : <PaidCheckout checkout={checkout.data} />)}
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

function PaidCheckout({ checkout }: { checkout: Checkout }) {
  const session = useSession()
  const [sending, setSending] = useState(false)
  const form = useForm<Values>({
    defaultValues: {
      first_name: checkout.billing.first_name ?? '',
      last_name: checkout.billing.last_name ?? '',
      email: checkout.billing.email ?? '',
      phone: checkout.billing.phone ?? '',
      address: checkout.billing.address ?? '',
      city: checkout.billing.city ?? '',
      postcode: checkout.billing.postcode ?? '',
      country: checkout.billing.country ?? '',
      payment_methods: checkout.payment_methods.length === 1 ? checkout.payment_methods[0]!.value : '',
    },
  })
  const countries = checkout.countries.map((name) => ({ value: name, label: name }))
  const required = { required: 'Required' }

  const submit = form.handleSubmit((values) => {
    setSending(true)
    submitClassicForm(classicUrl(session, checkout.action), paymentFields(checkout, values))
  })

  return (
    <form onSubmit={submit} noValidate className="grid gap-4 lg:grid-cols-[1fr_20rem]">
      <div className="grid min-w-0 gap-4">
        <FormSection title="Billing details" icon={UserRound} description="Shown on the invoice.">
          <FormGrid columns={2}>
            <TextField control={form.control} name="first_name" label="First name" required rules={required} autoComplete="given-name" />
            <TextField control={form.control} name="last_name" label="Last name" autoComplete="family-name" />
            <TextField control={form.control} name="email" label="Email" type="email" required rules={required} autoComplete="email" />
            <TextField
              control={form.control}
              name="phone"
              label="Phone"
              required
              rules={{ required: 'Required', pattern: { value: /^\+?\d{6,15}$/, message: 'Digits only, with the country code' } }}
              inputMode="tel"
              autoComplete="tel"
            />
            <TextField control={form.control} name="address" label="Address" required rules={required} autoComplete="street-address" className="sm:col-span-2" />
            <TextField control={form.control} name="city" label="City" required rules={required} autoComplete="address-level2" />
            <TextField control={form.control} name="postcode" label="Postcode" autoComplete="postal-code" />
            <ComboboxField control={form.control} name="country" label="Country" required options={countries} clearable={false} rules={required} />
          </FormGrid>
        </FormSection>

        <FormSection title="Pay with" icon={CreditCard}>
          {checkout.payment_methods.length === 0 ? (
            <FormAlert message="No payment method is available. Contact support." />
          ) : (
            <Controller
              control={form.control}
              name="payment_methods"
              rules={{ required: 'Choose how to pay' }}
              render={({ field, fieldState }) => (
                <div className="grid gap-2">
                  <RadioGroup value={field.value} onValueChange={field.onChange} className="grid gap-2 sm:grid-cols-2" aria-label="Payment method">
                    {checkout.payment_methods.map((method) => (
                      <Label
                        key={method.value}
                        className={cn(
                          'flex cursor-pointer items-center gap-3 rounded-lg border border-line bg-card px-4 py-3 text-body font-semibold text-ink transition hover:border-input',
                          field.value === method.value && 'border-brand-600 bg-brand-soft',
                        )}
                      >
                        <RadioGroupItem value={method.value} />
                        {method.label}
                      </Label>
                    ))}
                  </RadioGroup>
                  {fieldState.error && <p className="text-meta font-medium text-destructive">{fieldState.error.message}</p>}
                </div>
              )}
            />
          )}
        </FormSection>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <p className="mr-auto flex items-center gap-1.5 text-meta text-ink-soft">
            <Lock className="size-3.5" aria-hidden />
            You finish paying on the payment provider's page.
          </p>
          <Button asChild variant="ghost">
            <Link to={checkout.back}>Cancel</Link>
          </Button>
          <Button type="submit" disabled={sending || checkout.payment_methods.length === 0} className="min-w-40">
            {sending && <Loader2 className="animate-spin" />}
            Pay {checkout.total_label}
          </Button>
        </div>
      </div>
      <OrderSummary checkout={checkout} />
    </form>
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
