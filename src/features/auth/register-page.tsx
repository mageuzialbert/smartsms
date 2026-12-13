import { useId, useMemo, useState, type ReactNode } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery } from '@tanstack/react-query'
import { ArrowLeft, Check, Globe2, Info, WifiOff, XCircle } from 'lucide-react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Link, Navigate, useNavigate } from 'react-router'
import { z } from 'zod'

import { ComboboxField, SelectField, TextField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { ErrorState, FullPageSpinner } from '@/components/states'
import { Button } from '@/components/ui/button'
import { AUTH_LINK_CLASS, AuthFrame, NoticeBox, type Notice } from '@/features/auth/auth-frame'
import { PASSWORD_MIN } from '@/features/auth/password-rules'
import { useSessionQuery, useStartSession } from '@/features/auth/session'
import { submitClassicForm } from '@/features/billing/api'
import { api, describeError } from '@/lib/api'
import { TIMEZONES } from '@/lib/timezones'
import { cn } from '@/lib/utils'
import type { Session } from '@/types/api'

/** The classic (Blade) app: a paid plan finishes on its register page, which shows the payment step. */
const CLASSIC_BASE = (import.meta.env.VITE_CLASSIC_URL ?? '').replace(/\/$/, '')

interface RegisterOptions {
  allowed: boolean
  blocked_message: string | null
  captcha: boolean
  plans: { id: number; name: string; description: string | null; free: boolean; price: string; period: string; units: string }[]
  payment_methods: { type: string; name: string; is_default: boolean }[]
  tax_note: string | null
  countries: string[]
  default_country: string | null
  languages: { code: string; name: string }[]
  default_locale: string
  csrf_token: string
}

const nameText = /^[\p{L}\s\-'.]*$/u

const schema = z
  .object({
    first_name: z.string().trim().min(1, 'Enter your first name').max(255).regex(nameText, 'Use letters only'),
    last_name: z.string().trim().max(255).regex(nameText, 'Use letters only'),
    email: z.string().trim().min(1, 'Enter your email address').email('Enter a valid email address'),
    password: z.string().min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters`),
    password_confirmation: z.string().min(1, 'Type the password again'),
    phone: z
      .string()
      .trim()
      .min(1, 'Enter your phone number')
      .regex(/^\+?[\d\s\-().]{7,20}$/, 'Enter the number with the country code, e.g. 255712345678'),
    company: z.string().trim().max(255),
    address: z.string().trim().min(1, 'Enter your address'),
    city: z.string().trim().min(1, 'Enter your city'),
    postcode: z.string().trim().max(20),
    country: z.string().min(1, 'Choose your country'),
    timezone: z.string().min(1, 'Choose your time zone'),
    locale: z.string().min(1, 'Choose a language'),
    plans: z.string().min(1, 'Choose a plan'),
    payment_methods: z.string(),
  })
  .refine((values) => values.password === values.password_confirmation, {
    path: ['password_confirmation'],
    message: 'The two passwords are not the same',
  })

type Values = z.infer<typeof schema>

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

  const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const form = useForm<Values>({
    resolver: zodResolver(schema),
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
      postcode: '',
      country: options.default_country && options.countries.includes(options.default_country) ? options.default_country : '',
      timezone: TIMEZONES.some((zone) => zone.value === browserZone) ? browserZone : '',
      locale: options.languages.some((language) => language.code === options.default_locale) ? options.default_locale : (options.languages[0]?.code ?? 'en'),
      plans: options.plans.length === 1 ? String(options.plans[0].id) : '',
      payment_methods: options.payment_methods.find((method) => method.is_default)?.type ?? '',
    },
  })

  const planId = useWatch({ control: form.control, name: 'plans' })
  const plan = options.plans.find((item) => String(item.id) === planId)
  const paid = !!plan && !plan.free

  const countries = useMemo(() => options.countries.map((name) => ({ value: name, label: name })), [options.countries])
  const languages = useMemo(() => options.languages.map((language) => ({ value: language.code, label: language.name })), [options.languages])

  const register = useMutation({
    mutationFn: async (values: Values) => {
      await api.get('/auth/csrf')
      return (await api.post<{ next: 'done'; session: Session } | { next: 'payment'; action: string }>('/auth/register', values)).data
    },
    onSuccess: (result, values) => {
      if (result.next === 'done') {
        startSession(result.session)
        navigate('/', { replace: true })
        return
      }
      // Paid plan: the classic page makes the account and opens the payment step.
      const fields: [string, string][] = [['_token', options.csrf_token]]
      for (const [key, value] of Object.entries(values)) fields.push([key, String(value).trim()])
      submitClassicForm(`${CLASSIC_BASE}${result.action}`, fields)
    },
    onError: (error) => {
      const { status } = describeError(error)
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
    },
  })

  const onSubmit = form.handleSubmit((values) => {
    setNotice(null)
    if (paid && !values.payment_methods) {
      form.setError('payment_methods', { message: 'Choose how to pay' })
      return
    }
    register.mutate(values)
  })

  const busy = register.isPending || register.isSuccess
  const { errors } = form.formState

  return (
    <AuthFrame footer={<BackToSignIn label="I already have an account" />}>
      <form onSubmit={onSubmit} noValidate className="glass-panel grid w-full max-w-2xl gap-7 rounded-xl p-6 sm:p-8" aria-labelledby={`${id}-title`}>
        <div className="grid gap-1">
          <h1 id={`${id}-title`} className="text-display font-semibold tracking-tight text-ink">
            Create your account
          </h1>
          <p className="text-body text-ink-muted">A few details about you, then choose a plan.</p>
        </div>

        {notice && <NoticeBox notice={notice} />}

        <Part title="Your account">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField control={form.control} name="first_name" label="First name" required autoComplete="given-name" autoFocus disabled={busy} />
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
          </div>
        </Part>

        <Part title="Contact details" description="Used on your invoices.">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              control={form.control}
              name="phone"
              label="Phone"
              required
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="e.g. 255712345678"
              description="With the country code."
              disabled={busy}
            />
            <TextField control={form.control} name="company" label="Company" autoComplete="organization" disabled={busy} />
            <TextField control={form.control} name="address" label="Address" required autoComplete="street-address" className="sm:col-span-2" disabled={busy} />
            <TextField control={form.control} name="city" label="City" required autoComplete="address-level2" disabled={busy} />
            <TextField control={form.control} name="postcode" label="Postcode" autoComplete="postal-code" disabled={busy} />
            <ComboboxField control={form.control} name="country" label="Country" required options={countries} clearable={false} placeholder="Choose a country…" disabled={busy} />
            <ComboboxField control={form.control} name="timezone" label="Time zone" required options={TIMEZONES} clearable={false} placeholder="Choose a time zone…" disabled={busy} />
            {languages.length > 1 && <SelectField control={form.control} name="locale" label="Language" required options={languages} disabled={busy} />}
          </div>
        </Part>

        <Part title="Plan">
          <Controller
            control={form.control}
            name="plans"
            render={({ field, fieldState }) => (
              <div className="grid gap-2">
                <div role="radiogroup" aria-label="Plan" className="grid gap-3 sm:grid-cols-2">
                  {options.plans.map((item) => (
                    <ChoiceCard
                      key={item.id}
                      selected={field.value === String(item.id)}
                      disabled={busy}
                      onSelect={() => {
                        field.onChange(String(item.id))
                        form.clearErrors('payment_methods')
                      }}
                    >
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
              </div>
            )}
          />
        </Part>

        {paid && (
          <Part title="How to pay" description={options.tax_note ?? 'You pay on the next page; the account is ready once the payment goes through.'}>
            <Controller
              control={form.control}
              name="payment_methods"
              render={({ field }) => (
                <div role="radiogroup" aria-label="How to pay" className="grid gap-2 sm:grid-cols-2">
                  {options.payment_methods.map((method) => (
                    <ChoiceCard key={method.type} selected={field.value === method.type} disabled={busy} onSelect={() => field.onChange(method.type)} compact>
                      <span className="text-body font-medium text-ink">{method.name}</span>
                    </ChoiceCard>
                  ))}
                </div>
              )}
            />
            {errors.payment_methods && <p className="mt-2 text-meta font-medium text-destructive">{errors.payment_methods.message}</p>}
            {options.payment_methods.length === 0 && <p className="text-body text-ink-muted">No way to pay is set up yet. Choose a free plan or contact support.</p>}
          </Part>
        )}

        <div className="flex justify-end border-t border-border pt-5">
          <Button type="submit" className="h-10 w-full text-emphasis font-semibold sm:w-auto sm:min-w-48" disabled={busy}>
            {busy ? (paid ? 'Opening payment…' : 'Creating account…') : paid ? 'Continue to payment' : 'Create account'}
          </Button>
        </div>
      </form>
    </AuthFrame>
  )
}

function Part({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="grid gap-3">
      <div>
        <h2 className="text-emphasis font-semibold text-ink">{title}</h2>
        {description && <p className="text-meta text-ink-soft">{description}</p>}
      </div>
      {children}
    </section>
  )
}

function ChoiceCard({
  selected,
  disabled,
  onSelect,
  compact,
  children,
}: {
  selected: boolean
  disabled?: boolean
  onSelect: () => void
  compact?: boolean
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
        'relative grid gap-1 rounded-lg border bg-card text-left transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/30 focus-visible:outline-none disabled:opacity-60',
        compact ? 'px-3.5 py-3 pr-10' : 'p-4 pr-10',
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
