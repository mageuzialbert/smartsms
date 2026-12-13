import { useCallback, useId, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { zodResolver } from '@hookform/resolvers/zod'
import { isAxiosError } from 'axios'
import { ArrowBigUp, CircleCheck, Clock, Eye, EyeOff, LockKeyhole, LogOut, TimerOff, WifiOff } from 'lucide-react'
import { Controller, useForm } from 'react-hook-form'
import { Link, Navigate, useLocation } from 'react-router'
import { z } from 'zod'

import { FullPageSpinner } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { AUTH_CARD_CLASS, AUTH_LINK_CLASS, AuthFrame, NoticeBox, type Notice } from '@/features/auth/auth-frame'
import { formatWait, useRetryLock } from '@/features/auth/auth-retry'
import {
  isTwoFactorStep,
  twoFactorQueryKey,
  useLogin,
  useLoginOptions,
  useSessionQuery,
  useTwoFactorStatus,
  wasSessionEnded,
  type LoginValues,
  type TwoFactorDetails,
} from '@/features/auth/session'
import { TwoStepForm } from '@/features/auth/two-step-form'
import { api, describeError } from '@/lib/api'

const schema = z.object({
  email: z.string().trim().min(1, 'Enter your email address').email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
  remember: z.boolean(),
})

/** Plain words for the account checks the server makes after the password is right. */
const BLOCKED_MESSAGES: Record<string, string> = {
  user_inactive: 'This account is switched off. Contact support to turn it back on.',
}

export function LoginPage() {
  const id = useId()
  const location = useLocation()
  const { data: session, isPending } = useSessionQuery()
  const options = useLoginOptions()
  const login = useLogin()
  const queryClient = useQueryClient()
  // The password was right and a code is on its way (also after a reload, from the server).
  const [twoFactor, setTwoFactor] = useState<TwoFactorDetails | null>(null)
  const twoFactorStatus = useTwoFactorStatus(!isPending && !session && !twoFactor)

  const [showPassword, setShowPassword] = useState(false)
  const [capsLock, setCapsLock] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(() => {
    // Back from "Reset password" (reset-password-page.tsx) with the new password set.
    if ((location.state as { passwordReset?: boolean } | null)?.passwordReset) {
      return { tone: 'success', icon: CircleCheck, text: 'Your password is changed. Sign in with the new one.' }
    }
    return wasSessionEnded()
      ? { tone: 'info', icon: LogOut, text: 'You were signed out. Sign in again to go back to the page you were on.' }
      : null
  })
  // Too many tries: the button waits as long as the server asks; then the note has done its job.
  const { secondsLeft, locked, lock } = useRetryLock(useCallback(() => setNotice(null), []))

  const form = useForm<LoginValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '', remember: false },
  })

  const from = (location.state as { from?: string } | null)?.from ?? '/'

  if (isPending || (!session && !twoFactor && twoFactorStatus.isPending)) {
    return <FullPageSpinner />
  }
  if (session) {
    return <Navigate to={from} replace />
  }

  const pendingCode: TwoFactorDetails | null =
    twoFactor ?? (twoFactorStatus.data?.pending && twoFactorStatus.data.sent_to ? { sent_to: twoFactorStatus.data.sent_to, expires_at: twoFactorStatus.data.expires_at ?? null } : null)

  const leaveTwoStep = (next: Notice | null) => {
    setTwoFactor(null)
    queryClient.setQueryData(twoFactorQueryKey, { pending: false })
    setNotice(next)
    form.setValue('password', '')
  }

  if (pendingCode) {
    return (
      <AuthFrame>
        <TwoStepForm
          details={pendingCode}
          onCancel={() => {
            void api.post('/auth/logout').catch(() => undefined)
            leaveTwoStep(null)
          }}
          onExpired={() => leaveTwoStep({ tone: 'warning', icon: TimerOff, text: 'The sign-in code ran out. Sign in again to get a new one.' })}
        />
      </AuthFrame>
    )
  }

  // The code of an earlier, half-done sign-in ran out while the page was away.
  const shownNotice: Notice | null =
    notice ?? (twoFactorStatus.data?.expired ? { tone: 'warning', icon: TimerOff, text: 'The sign-in code ran out. Sign in again to get a new one.' } : null)

  const onSubmit = form.handleSubmit((values) => {
    setNotice(null)
    queryClient.setQueryData(twoFactorQueryKey, { pending: false })
    login.mutate(values, {
      onSuccess: (result) => {
        if (isTwoFactorStep(result)) setTwoFactor(result.two_factor)
      },
      onError: (error) => {
        const { status, message, fieldErrors } = describeError(error)
        const reason = isAxiosError(error) ? (error.response?.data as { reason?: string } | undefined)?.reason : undefined

        if (status === 429) {
          lock(error)
          setNotice({ tone: 'warning', icon: Clock, text: 'Too many tries. Wait a minute, then try again.' })
        } else if (fieldErrors.account) {
          setNotice({ tone: 'danger', icon: LockKeyhole, text: (reason && BLOCKED_MESSAGES[reason]) || fieldErrors.account })
        } else if (fieldErrors.email) {
          // Wrong email or password: keep the email, clear the password for the next try.
          form.setError('email', { message: 'Wrong email or password. Check both and try again.' })
          form.setValue('password', '')
          // After the button and boxes come back from the busy state.
          window.requestAnimationFrame(() => form.setFocus('password'))
        } else if (status === null) {
          setNotice({ tone: 'warning', icon: WifiOff, text: 'Can’t reach the server. Check the internet connection and try again.' })
        } else {
          setNotice({ tone: 'danger', icon: LockKeyhole, text: message })
        }
      },
    })
  })

  const readCapsLock = (event: KeyboardEvent<HTMLInputElement>) => {
    setCapsLock(event.getModifierState('CapsLock'))
  }

  const { errors } = form.formState
  const busy = login.isPending

  return (
    <AuthFrame footer={<Footer allowRegistration={!!options.data?.allow_registration} />}>
      <form
        onSubmit={onSubmit}
        noValidate
        className={AUTH_CARD_CLASS}
        aria-labelledby={`${id}-title`}
      >
        <div className="grid gap-1">
          <h1 id={`${id}-title`} className="text-display font-semibold tracking-tight text-ink">
            Sign in
          </h1>
          <p className="text-body text-ink-muted">Use the email address of your account.</p>
        </div>

        {shownNotice && <NoticeBox notice={shownNotice} />}

        <div className="grid gap-1.5">
          <Label htmlFor={`${id}-email`}>Email</Label>
          <Input
            id={`${id}-email`}
            type="email"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            autoFocus
            placeholder="you@company.co.tz"
            readOnly={busy}
            className="h-10"
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? `${id}-email-error` : undefined}
            {...form.register('email')}
          />
          {errors.email && (
            <p id={`${id}-email-error`} className="text-meta font-medium text-destructive">
              {errors.email.message}
            </p>
          )}
        </div>

        <div className="grid gap-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <Label htmlFor={`${id}-password`}>Password</Label>
            <Link to="/password/reset" className={`${AUTH_LINK_CLASS} text-meta`}>
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Input
              id={`${id}-password`}
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••"
              readOnly={busy}
              className="h-10 pr-11"
              aria-invalid={!!errors.password}
              aria-describedby={errors.password ? `${id}-password-error` : undefined}
              onKeyDown={readCapsLock}
              onKeyUp={readCapsLock}
              {...form.register('password', { onBlur: () => setCapsLock(false) })}
            />
            <button
              type="button"
              onClick={() => setShowPassword((shown) => !shown)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              className="absolute top-0.5 right-0.5 flex size-9 items-center justify-center rounded-md text-ink-soft hover:bg-raised hover:text-ink focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {showPassword ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
            </button>
          </div>
          {errors.password && (
            <p id={`${id}-password-error`} className="text-meta font-medium text-destructive">
              {errors.password.message}
            </p>
          )}
          {capsLock && (
            <p role="status" className="flex items-center gap-1.5 text-meta font-medium text-warning">
              <ArrowBigUp className="size-3.5" aria-hidden />
              Caps Lock is on
            </p>
          )}
        </div>

        <div className="flex min-h-6 items-center gap-2">
          <Controller
            control={form.control}
            name="remember"
            render={({ field }) => (
              <Checkbox
                id={`${id}-remember`}
                checked={field.value}
                disabled={busy}
                onCheckedChange={(checked) => field.onChange(checked === true)}
              />
            )}
          />
          <Label htmlFor={`${id}-remember`} className="font-normal text-ink-muted">
            Keep me signed in on this device
          </Label>
        </div>

        {/* No spinner on the button: the words say what is happening. */}
        <Button type="submit" className="h-10 w-full text-emphasis font-semibold" disabled={busy || locked}>
          {locked ? `Try again in ${formatWait(secondsLeft)}` : busy ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
    </AuthFrame>
  )
}

function Footer({ allowRegistration }: { allowRegistration: boolean }): ReactNode {
  return (
    <div className="grid justify-items-center gap-1.5 text-center">
      {allowRegistration && (
        <p className="text-body text-ink-muted">
          No account yet?{' '}
          <Link to="/register" className={AUTH_LINK_CLASS}>
            Create one
          </Link>
        </p>
      )}
      <p className="text-meta text-ink-soft">Can’t sign in? Contact support to check your account.</p>
    </div>
  )
}
