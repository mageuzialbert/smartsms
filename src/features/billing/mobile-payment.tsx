import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Loader2, Lock, Smartphone, XCircle } from 'lucide-react'
import { Link } from 'react-router'

import { FormSection } from '@/components/form/form-kit'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { api, describeError } from '@/lib/api'
import { formatNumber } from '@/lib/format'
import { useApiAction } from '@/lib/resource'
import { cn } from '@/lib/utils'

import { localPhone, normalizePhone, operatorFor, type Operator, type Payment, type PaymentOptions } from './api'

/** How long the page waits for the PIN before it stops asking. */
const WAIT_MS = 3 * 60 * 1000

/** Everything a successful payment can change. */
const REFRESH = ['session', 'billing', 'top-up', 'dashboard', 'invoices', 'senderid', 'numbers', 'keywords']

/**
 * Pay with mobile money: the payer's number and network, then "Pay". The
 * server prices the order and iPAB Pay sends the PIN prompt; the page then
 * follows the payment until it succeeds or fails.
 *
 * `path` is the pay endpoint and `body` what it needs besides the number
 * (the top-up amount). With `disabled` the button stays off (e.g. no amount yet).
 */
export function MobilePayment({
  options,
  path,
  body,
  totalLabel,
  back,
  disabled,
  children,
}: {
  options: PaymentOptions
  path: string
  body?: Record<string, unknown>
  totalLabel: string
  back: string
  disabled?: boolean
  children?: ReactNode
}) {
  const [phone, setPhone] = useState(localPhone(options.phone))
  const [operator, setOperator] = useState<Operator | ''>(options.operator ?? '')
  const [phoneError, setPhoneError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [payment, setPayment] = useState<Payment | null>(null)
  const pay = useApiAction<{ phone: string; operator: Operator }, Payment>(({ phone, operator }) => ['post', path, { ...body, phone, operator }], [])

  if (payment) {
    return <PaymentProgress initial={payment} totalLabel={totalLabel} back={back} onRetry={() => setPayment(null)} />
  }

  if (!options.payable) {
    return (
      <Alert className="rounded-xl">
        <AlertDescription>Mobile payment is not available right now. Please try again later or contact support.</AlertDescription>
      </Alert>
    )
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    const normalized = normalizePhone(phone)
    if (!normalized) {
      setPhoneError('Enter a Tanzanian mobile number, e.g. 0712 345 678')
      return
    }
    if (!operator) {
      setError('Choose your mobile network')
      return
    }
    pay.mutate(
      { phone: normalized, operator },
      {
        onSuccess: (result) => setPayment(result.data!),
        onError: (failure) => {
          const info = describeError(failure)
          if (info.fieldErrors.phone) setPhoneError(info.fieldErrors.phone)
          setError(info.fieldErrors.phone ? null : info.message)
        },
      },
    )
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      {children}
      <FormSection title="Pay with mobile money" icon={Smartphone} description="We send a PIN prompt to this phone.">
        <div className="grid gap-4">
          <div className="grid gap-1.5 sm:max-w-sm">
            <Label htmlFor="pay-phone" className="text-body font-semibold text-ink">
              Mobile number
            </Label>
            <Input
              id="pay-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="0712 345 678"
              value={phone}
              aria-invalid={!!phoneError}
              aria-describedby={phoneError ? 'pay-phone-error' : undefined}
              onChange={(event) => {
                setPhone(event.target.value)
                setPhoneError(null)
                const guess = operatorFor(event.target.value)
                if (guess) setOperator(guess)
              }}
              className="h-11 text-emphasis tabular-nums"
            />
            {phoneError && (
              <p id="pay-phone-error" className="text-meta font-medium text-destructive">
                {phoneError}
              </p>
            )}
          </div>
          <RadioGroup value={operator} onValueChange={(value) => setOperator(value as Operator)} className="grid gap-2 sm:grid-cols-2" aria-label="Mobile network">
            {options.operators.map((item) => (
              <Label
                key={item.value}
                className={cn(
                  'flex cursor-pointer items-center gap-3 rounded-lg border border-line bg-card px-4 py-3 text-body font-semibold text-ink transition hover:border-input',
                  operator === item.value && 'border-brand-600 bg-brand-soft',
                )}
              >
                <RadioGroupItem value={item.value} />
                {item.label}
              </Label>
            ))}
          </RadioGroup>
        </div>
      </FormSection>

      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button asChild variant="ghost">
          <Link to={back}>Cancel</Link>
        </Button>
        <Button type="submit" disabled={disabled || pay.isPending} className="min-w-40">
          {pay.isPending && <Loader2 className="animate-spin" />}
          Pay {totalLabel}
        </Button>
      </div>
      <p className="flex items-center justify-end gap-1.5 text-meta text-ink-soft">
        <Lock className="size-3.5" aria-hidden />
        Secured by iPAB Pay. You confirm with your PIN on your phone.
      </p>
    </form>
  )
}

/** Waits for the PIN, then shows the outcome. */
function PaymentProgress({ initial, totalLabel, back, onRetry }: { initial: Payment; totalLabel: string; back: string; onRetry: () => void }) {
  const queryClient = useQueryClient()
  const [timedOut, setTimedOut] = useState(false)
  const query = useQuery({
    queryKey: ['payments', initial.uid],
    queryFn: async () => (await api.get<{ data: Payment }>(`/payments/${initial.uid}`)).data.data,
    initialData: initial,
    staleTime: 0,
    // Asks again every 3 s until the payment is settled or the wait is over.
    refetchInterval: (current) => (current.state.data?.status === 'pending' && !timedOut ? 3000 : false),
  })
  const payment = query.data
  const waiting = payment.status === 'pending' && !timedOut

  useEffect(() => {
    if (payment.status !== 'pending') return
    const timer = setTimeout(() => setTimedOut(true), WAIT_MS)
    return () => clearTimeout(timer)
  }, [payment.status])

  useEffect(() => {
    if (payment.status === 'successful') {
      for (const root of REFRESH) void queryClient.invalidateQueries({ queryKey: [root] })
    }
  }, [payment.status, queryClient])

  if (payment.status === 'successful') {
    return (
      <Outcome tone="success" title={payment.delivered ? 'Payment received' : 'Payment received, finishing your order'}>
        <p>
          {payment.title}
          {payment.receipt && <> · Receipt {payment.receipt}</>}
        </p>
        {!payment.delivered && <p>{payment.failure_reason ?? 'Our team will finish it shortly.'}</p>}
        {payment.kind === 'top-up' && payment.delivered && payment.units !== null && <p>{formatNumber(payment.units)} units were added to your balance.</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          {payment.invoice_uid && (
            <Button asChild variant="outline">
              <Link to={`/invoices/${payment.invoice_uid}`}>View invoice</Link>
            </Button>
          )}
          <Button asChild>
            <Link to={back}>Done</Link>
          </Button>
        </div>
      </Outcome>
    )
  }

  if (payment.status === 'failed') {
    return (
      <Outcome tone="danger" title="Payment not completed">
        <p>{payment.failure_reason ?? 'The payment was not completed.'}</p>
        <RetryButtons back={back} onRetry={onRetry} />
      </Outcome>
    )
  }

  if (!waiting) {
    return (
      <Outcome tone="danger" title="No confirmation yet">
        <p>
          We have not heard back from {payment.operator_label}. If money left your account, it will be applied automatically within a few minutes; check
          your invoices. Otherwise, try again.
        </p>
        <RetryButtons back={back} onRetry={onRetry} />
      </Outcome>
    )
  }

  return (
    <section className="glass-panel grid justify-items-center gap-3 rounded-xl px-6 py-12 text-center" aria-live="polite">
      <Loader2 className="size-8 animate-spin text-brand-600" aria-hidden />
      <h2 className="text-title font-extrabold text-ink">Check your phone</h2>
      <p className="max-w-md text-body text-ink-muted">
        We sent a payment request to {localPhone(payment.phone)} ({payment.operator_label}). Enter your PIN to pay {totalLabel} for {payment.title}.
      </p>
      <p className="text-meta text-ink-soft">This page updates by itself. Keep it open.</p>
    </section>
  )
}

function RetryButtons({ back, onRetry }: { back: string; onRetry: () => void }) {
  return (
    <div className="mt-4 flex flex-wrap gap-2">
      <Button onClick={onRetry}>Try again</Button>
      <Button asChild variant="ghost">
        <Link to={back}>Cancel</Link>
      </Button>
    </div>
  )
}

function Outcome({ tone, title, children }: { tone: 'success' | 'danger'; title: string; children: ReactNode }) {
  const Icon = tone === 'success' ? CheckCircle2 : XCircle
  return (
    <section className="glass-panel grid gap-2 rounded-xl p-6" aria-live="polite">
      <div className="flex items-center gap-2">
        <Icon className={cn('size-6', tone === 'success' ? 'text-emerald-600' : 'text-destructive')} aria-hidden />
        <h2 className="text-title font-extrabold text-ink">{title}</h2>
      </div>
      <div className="grid gap-1 text-body text-ink-muted">{children}</div>
    </section>
  )
}
