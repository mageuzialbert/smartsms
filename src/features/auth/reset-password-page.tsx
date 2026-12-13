import { useCallback, useId, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { ArrowLeft, Clock, LinkIcon, WifiOff, XCircle } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import { AUTH_CARD_CLASS, AUTH_LINK_CLASS, AuthFrame, NoticeBox, type Notice } from '@/features/auth/auth-frame'
import { AuthInput, AuthPasswordInput } from '@/features/auth/auth-input'
import { formatWait, useRetryLock } from '@/features/auth/auth-retry'
import { newPasswordSchema, PASSWORD_MIN } from '@/features/auth/password-rules'
import { api, describeError } from '@/lib/api'

const schema = z
  .object({ email: z.string().trim().min(1, 'Enter your email address').email('Enter a valid email address') })
  .and(newPasswordSchema)

type Values = z.infer<typeof schema>

/** The page the "reset password" email links to: choose a new password. */
export function ResetPasswordPage() {
  const id = useId()
  const navigate = useNavigate()
  const { token = '' } = useParams()
  const [search] = useSearchParams()
  const [notice, setNotice] = useState<Notice | null>(null)
  const { secondsLeft, locked, lock } = useRetryLock(useCallback(() => setNotice(null), []))
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: search.get('email') ?? '', password: '', password_confirmation: '' },
  })

  const reset = useMutation({
    mutationFn: async (values: Values) => {
      await api.get('/auth/csrf')
      return (await api.post<{ message: string }>('/auth/password/reset', { ...values, token })).data
    },
    onSuccess: () => navigate('/login', { replace: true, state: { passwordReset: true } }),
    onError: (error) => {
      const { status, message, fieldErrors } = describeError(error)
      if (status === 429) {
        lock(error)
        setNotice({ tone: 'warning', icon: Clock, text: 'Too many tries. Wait a minute, then try again.' })
      } else if (fieldErrors.token) {
        setNotice({
          tone: 'danger',
          icon: LinkIcon,
          text: (
            <>
              This link has expired or was already used, or the email address is not the one it was sent to.{' '}
              <Link to="/password/reset" className={AUTH_LINK_CLASS}>
                Ask for a new link
              </Link>
              .
            </>
          ),
        })
      } else if (fieldErrors.password || fieldErrors.email) {
        if (fieldErrors.email) form.setError('email', { message: fieldErrors.email })
        if (fieldErrors.password) form.setError('password', { message: fieldErrors.password }, { shouldFocus: true })
      } else if (status === null) {
        setNotice({ tone: 'warning', icon: WifiOff, text: 'Can’t reach the server. Check the internet connection and try again.' })
      } else {
        setNotice({ tone: 'danger', icon: XCircle, text: message })
      }
    },
  })

  const onSubmit = form.handleSubmit((values) => {
    setNotice(null)
    reset.mutate(values)
  })

  const { errors } = form.formState
  const busy = reset.isPending
  const emailKnown = !!search.get('email')

  return (
    <AuthFrame
      footer={
        <Link to="/login" className={`${AUTH_LINK_CLASS} inline-flex items-center gap-1.5 text-body`}>
          <ArrowLeft className="size-4" aria-hidden />
          Back to sign in
        </Link>
      }
    >
      <form onSubmit={onSubmit} noValidate className={AUTH_CARD_CLASS} aria-labelledby={`${id}-title`}>
        <div className="grid gap-1">
          <h1 id={`${id}-title`} className="text-display font-semibold tracking-tight text-ink">
            Choose a new password
          </h1>
          <p className="text-body text-ink-muted">After this you sign in with the new password.</p>
        </div>

        {notice && <NoticeBox notice={notice} />}

        <AuthInput
          label="Email"
          type="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          readOnly={busy || emailKnown}
          className={emailKnown ? 'bg-raised text-ink-muted' : undefined}
          error={errors.email?.message}
          {...form.register('email')}
        />
        <AuthPasswordInput
          label="New password"
          autoComplete="new-password"
          autoFocus
          readOnly={busy}
          hint={`At least ${PASSWORD_MIN} characters.`}
          error={errors.password?.message}
          {...form.register('password')}
        />
        <AuthPasswordInput
          label="New password again"
          autoComplete="new-password"
          readOnly={busy}
          error={errors.password_confirmation?.message}
          {...form.register('password_confirmation')}
        />

        <Button type="submit" className="h-10 w-full text-emphasis font-semibold" disabled={busy || locked}>
          {locked ? `Try again in ${formatWait(secondsLeft)}` : busy ? 'Saving…' : 'Save the new password'}
        </Button>
      </form>
    </AuthFrame>
  )
}
