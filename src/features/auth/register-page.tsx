import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery } from '@tanstack/react-query'
import { ArrowLeft, Check, Globe2, Info, WifiOff, XCircle } from 'lucide-react'
import { Controller, useForm, useWatch, type FieldPath } from 'react-hook-form'
import { Link, Navigate, useNavigate } from 'react-router'
import { z } from 'zod'

import { TextField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { ErrorState, FullPageSpinner } from '@/components/states'
import { Button } from '@/components/ui/button'
import { AUTH_LINK_CLASS, AuthFrame, NoticeBox, type Notice } from '@/features/auth/auth-frame'
import { PASSWORD_MIN } from '@/features/auth/password-rules'
import { useSessionQuery, useStartSession } from '@/features/auth/session'
import { normalizePhone } from '@/features/billing/api'
import { api, describeError } from '@/lib/api'
import { cn } from '@/lib/utils'
import type { Session } from '@/types/api'

/** The classic (Blade) app: a paid plan finishes on its register page, which shows the payment step. */
const CLASSIC_BASE = (import.meta.env.VITE_CLASSIC_URL ?? '').replace(/\/$/, '')

interface RegisterOptions {
  allowed: boolean
  blocked_message: string | null
  captcha: boolean
  plans: { id: number; name: string; description: string | null; free: boolean; price: string; period: string; units: string }[]
  tax_note: string | null
  countries: string[]
  default_country: string | null
  languages: { code: string; name: string }[]
  default_locale: string
}

/** The platform serves Tanzania: these are sent with every sign-up and never asked. */
const HOME_COUNTRY = 'Tanzania'
const HOME_TIMEZONE = 'Africa/Dar_es_Salaam'

const nameText = /^[\p{L}\s\-'.]*$/u

// The address and city rules are the server's, so a slip shows on its own step.
const schema = z.object({
  first_name: z.string().trim().min(1, 'Enter your first name').max(255).regex(nameText, 'Use letters only'),
  last_name: z.string().trim().max(255).regex(nameText, 'Use letters only'),
  email: z.string().trim().min(1, 'Enter your email address').email('Enter a valid email address'),
  password: z.string().min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters`),
  password_confirmation: z.string().min(1, 'Type the password again'),
  phone: z
    .string()
    .trim()
    .min(1, 'Enter your phone number')
    .refine((value) => normalizePhone(value) !== null, 'Enter a Tanzanian mobile number, e.g. 0712 345 678'),
  company: z.string().trim().max(255),
  address: z
    .string()
    .trim()
    .min(1, 'Enter your address')
    .regex(/^[\p{L}\p{N}\s\-,.]+$/u, 'Use letters, numbers, commas, full stops and hyphens only'),
  city: z
    .string()
    .trim()
    .min(1, 'Enter your city or town')
    .regex(/^[\p{L}\s-]+$/u, 'Use letters only'),
  plans: z.string().min(1, 'Choose a plan'),
})

type Values = z.infer<typeof schema>

const STEPS: { label: string; hint: string; fields: FieldPath<Values>[] }[] = [
  { label: 'Account', hint: 'Who you are and how you sign in.', fields: ['first_name', 'last_name', 'email', 'password', 'password_confirmation'] },
  { label: 'Contact', hint: 'Used on your invoices.', fields: ['phone', 'company', 'address', 'city'] },
  { label: 'Plan', hint: 'Choose the plan to start with.', fields: ['plans'] },
]
const LAST_STEP = STEPS.length - 1

/** "Create one" on the sign-in page: a new customer account with a plan. */
export function RegisterPage() {
  const { data: session, isPending } = useSessionQuery()
  const options = useQuery({
    queryKey: ['auth', 'register-options'],
    queryFn: async () => (await api.get<RegisterOptions>('/auth/register/options')).data,
    retry: false,
  })

  if (isPending || options.isPending) return <FullPageSpinner />
  if (session) return <Navigate to="/" replace />

  if (options.error) {
    const closed = describeError(options.error).status === 404
    return (
      <AuthFrame footer={<BackToSignIn />}>
        <MessageCard
          icon={closed ? XCircle : WifiOff}
          title={closed ? 'Sign-up is closed' : 'Could not open the sign-up form'}
          body={closed ? 'New accounts are created by the platform’s team. Contact support to get one.' : <ErrorState error={options.error} onRetry={() => void options.refetch()} />}
        />
      </AuthFrame>
    )
  }

  const data = options.data
  if (data.captcha) {
    return (
      <AuthFrame footer={<BackToSignIn />}>
        <MessageCard
          icon={Info}
          title="Create your account"
          body={
            <>
              Sign-up uses a security check that only the classic page has.{' '}
              <a href={`${CLASSIC_BASE}/register`} className={AUTH_LINK_CLASS}>
                Open the sign-up page
              </a>
              .
            </>
          }
        />
      </AuthFrame>
    )
  }
  if (!data.allowed) {
    return (
      <AuthFrame footer={<BackToSignIn />}>
        <MessageCard
          icon={Globe2}
          title="Sign-up isn’t open where you are"
          body="New accounts can only be created from the countries the platform serves. Contact support if you think this is wrong."
        />
      </AuthFrame>
    )
  }

  return <RegisterForm options={data} />
}

function RegisterForm({ options }: { options: RegisterOptions }) {
  const id = useId()
  const navigate = useNavigate()
  const startSession = useStartSession()
  const [notice, setNotice] = useState<Notice | null>(null)
  const [step, setStep] = useState(0)

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    // Continue checks a step without submitting, so fields re-check themselves as they are corrected.
    mode: 'onTouched',
    defaultValues: {
      first_name: '',
      last_name: '',
      email: '',
      password: '',
      password_confirmation: '',
      phone: '',
      company: '',
      address: '',
      city: '',
      plans: options.plans.length === 1 ? String(options.plans[0].id) : '',
    },
  })
  const { setFocus, getFieldState } = form

  const planId = useWatch({ control: form.control, name: 'plans' })
  const plan = options.plans.find((item) => String(item.id) === planId)
  const paid = !!plan && !plan.free

  // Each step opens on its first wrong field, else its first field.
  useEffect(() => {
    const fields = STEPS[step].fields
    setFocus(fields.find((name) => getFieldState(name).invalid) ?? fields[0])
  }, [step, setFocus, getFieldState])

  const register = useMutation({
    mutationFn: async (values: Values) => {
      await api.get('/auth/csrf')
      return (
        await api.post<{ next: 'done'; session: Session } | { next: 'checkout'; checkout: string; session: Session }>('/auth/register', {
          ...values,
          phone: normalizePhone(values.phone) ?? values.phone,
          country: options.countries.includes(HOME_COUNTRY) ? HOME_COUNTRY : (options.default_country ?? ''),
          timezone: HOME_TIMEZONE,
          locale: options.languages.some((language) => language.code === options.default_locale) ? options.default_locale : (options.languages[0]?.code ?? 'en'),
        })
      ).data
    },
    onSuccess: (result) => {
      startSession(result.session)
      // Paid plan: the account is made; the plan is paid on the checkout page.
      navigate(result.next === 'checkout' ? result.checkout : '/', { replace: true })
    },
    onError: (error) => {
      const { status, fieldErrors } = describeError(error)
      if (status === 429) {
        setNotice({ tone: 'warning', icon: XCircle, text: 'Too many tries. Wait a minute, then try again.' })
        return
      }
      if (status === null) {
        setNotice({ tone: 'warning', icon: WifiOff, text: 'Can’t reach the server. Check the internet connection and try again.' })
        return
      }
      const message = applyServerErrors(form, error)
      if (message) setNotice({ tone: 'danger', icon: XCircle, text: message })
      // Back to the step that holds the first field the server refused.
      const wrong = STEPS.findIndex((item) => item.fields.some((name) => name in fieldErrors))
      if (wrong !== -1) setStep(wrong)
    },
  })

  const submit = form.handleSubmit((values) => register.mutate(values))

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setNotice(null)
    if (step === LAST_STEP) {
      await submit()
      return
    }
    if (!(await form.trigger(STEPS[step].fields, { shouldFocus: true }))) return
    if (step === 0 && form.getValues('password') !== form.getValues('password_confirmation')) {
      form.setError('password_confirmation', { message: 'The two passwords are not the same' }, { shouldFocus: true })
      return
    }
    setStep(step + 1)
  }

  const busy = register.isPending || register.isSuccess

  return (
    <AuthFrame footer={<BackToSignIn label="I already have an account" />}>
      <form onSubmit={(event) => void onSubmit(event)} noValidate className="glass-panel grid w-full max-w-lg gap-6 rounded-xl p-6 sm:p-8" aria-labelledby={`${id}-title`}>
        <div className="grid gap-1">
          <h1 id={`${id}-title`} className="text-display font-semibold tracking-tight text-ink">
            Create your account
          </h1>
          <p className="text-body text-ink-muted" aria-live="polite">
            Step {step + 1} of {STEPS.length}. {STEPS[step].hint}
          </p>
        </div>

        <ol className="flex items-center gap-2">
          {STEPS.map((item, index) => {
            const done = index < step
            return (
              <li key={item.label} className={cn('flex items-center gap-2', index > 0 && 'flex-1')}>
                {index > 0 && <span aria-hidden className={cn('h-px flex-1 transition-colors', index <= step ? 'bg-brand-600' : 'bg-border')} />}
                <button
                  type="button"
                  disabled={!done || busy}
                  onClick={() => setStep(index)}
                  aria-current={index === step ? 'step' : undefined}
                  aria-label={done ? `Back to ${item.label}` : undefined}
                  className={cn(
                    'flex items-center gap-2 rounded-full text-body font-medium focus-visible:ring-[3px] focus-visible:ring-ring/30 focus-visible:outline-none',
                    index === step ? 'text-ink' : done ? 'text-ink-muted hover:text-ink' : 'text-ink-soft',
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      'flex size-6 items-center justify-center rounded-full border text-meta font-semibold tabular-nums transition-colors',
                      index <= step ? 'border-brand-600 bg-brand-600 text-white' : 'border-input bg-card',
                    )}
                  >
                    {done ? <Check className="size-3.5" strokeWidth={3} /> : index + 1}
                  </span>
                  {item.label}
                </button>
              </li>
            )
          })}
        </ol>

        {notice && <NoticeBox notice={notice} />}

        <div key={step} className="grid animate-in gap-4 duration-200 fade-in slide-in-from-right-2 motion-reduce:animate-none sm:grid-cols-2">
          {step === 0 && (
            <>
              <TextField control={form.control} name="first_name" label="First name" required autoComplete="given-name" disabled={busy} />
              <TextField control={form.control} name="last_name" label="Last name" autoComplete="family-name" disabled={busy} />
              <TextField
                control={form.control}
                name="email"
                label="Email"
                required
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                className="sm:col-span-2"
                disabled={busy}
              />
              <TextField
                control={form.control}
                name="password"
                label="Password"
                required
                type="password"
                autoComplete="new-password"
                description={`At least ${PASSWORD_MIN} characters.`}
                disabled={busy}
              />
              <TextField control={form.control} name="password_confirmation" label="Password again" required type="password" autoComplete="new-password" disabled={busy} />
            </>
          )}

          {step === 1 && (
            <>
              <TextField
                control={form.control}
                name="phone"
                label="Mobile number"
                required
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="0712 345 678"
                disabled={busy}
              />
              <TextField control={form.control} name="company" label="Company" autoComplete="organization" disabled={busy} />
              <TextField control={form.control} name="address" label="Address" required autoComplete="street-address" className="sm:col-span-2" disabled={busy} />
              <TextField control={form.control} name="city" label="City or town" required autoComplete="address-level2" className="sm:col-span-2" disabled={busy} />
            </>
          )}

          {step === 2 && (
            <Controller
              control={form.control}
              name="plans"
              render={({ field, fieldState }) => (
                <div className="grid gap-2 sm:col-span-2">
                  <div role="radiogroup" aria-label="Plan" className="grid gap-3">
                    {options.plans.map((item) => (
                      <ChoiceCard key={item.id} selected={field.value === String(item.id)} disabled={busy} onSelect={() => field.onChange(String(item.id))}>
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="text-emphasis font-semibold text-ink">{item.name}</span>
                          <span className="text-emphasis font-semibold text-ink tabular-nums">{item.free ? 'No charge' : item.price}</span>
                        </span>
                        {item.description && <span className="text-body text-ink-muted">{item.description}</span>}
                        <span className="text-meta text-ink-soft">
                          {Number(item.units) > 0 ? `${item.units} SMS units` : 'No SMS units included'} · {item.period}
                        </span>
                      </ChoiceCard>
                    ))}
                  </div>
                  {fieldState.error && <p className="text-meta font-medium text-destructive">{fieldState.error.message}</p>}
                  {paid && (
                    <p className="text-body text-ink-muted">
                      {options.tax_note ? `${options.tax_note} ` : ''}Next you pay with M-Pesa, Mixx by Yas, Airtel Money or HaloPesa: we send a PIN prompt to your phone.
                    </p>
                  )}
                </div>
              )}
            />
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-border pt-5">
          {step > 0 ? (
            <Button type="button" variant="outline" className="h-10" disabled={busy} onClick={() => setStep(step - 1)}>
              <ArrowLeft className="size-4" aria-hidden />
              Back
            </Button>
          ) : (
            <span />
          )}
          <Button type="submit" className="h-10 min-w-36 text-emphasis font-semibold" disabled={busy}>
            {step < LAST_STEP ? 'Continue' : busy ? 'Creating account…' : paid ? 'Continue to payment' : 'Create account'}
          </Button>
        </div>
      </form>
    </AuthFrame>
  )
}

function ChoiceCard({
  selected,
  disabled,
  onSelect,
  children,
}: {
  selected: boolean
  disabled?: boolean
  onSelect: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        'relative grid gap-1 rounded-lg border bg-card p-4 pr-10 text-left transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/30 focus-visible:outline-none disabled:opacity-60',
        selected ? 'border-brand-600 bg-brand-50/60 dark:bg-brand-600/10' : 'border-input hover:border-ink-soft',
      )}
    >
      {children}
      <span
        aria-hidden
        className={cn(
          'absolute top-3.5 right-3.5 flex size-4.5 items-center justify-center rounded-full border',
          selected ? 'border-brand-600 bg-brand-600 text-white' : 'border-input bg-card',
        )}
      >
        {selected && <Check className="size-3" strokeWidth={3} />}
      </span>
    </button>
  )
}

function MessageCard({ icon: Icon, title, body }: { icon: typeof Info; title: string; body: ReactNode }) {
  return (
    <div className="glass-panel grid w-full max-w-[380px] gap-[18px] rounded-xl p-6">
      <span className="flex size-11 items-center justify-center rounded-full bg-raised text-ink-muted">
        <Icon className="size-5" aria-hidden />
      </span>
      <div className="grid gap-1">
        <h1 className="text-display font-semibold tracking-tight text-ink">{title}</h1>
        <div className="text-body text-ink-muted">{body}</div>
      </div>
    </div>
  )
}

function BackToSignIn({ label = 'Back to sign in' }: { label?: string }) {
  return (
    <Link to="/login" className={`${AUTH_LINK_CLASS} inline-flex items-center gap-1.5 text-body`}>
      <ArrowLeft className="size-4" aria-hidden />
      {label}
    </Link>
  )
}
