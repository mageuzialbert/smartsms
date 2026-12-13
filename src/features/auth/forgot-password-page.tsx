import { useCallback, useId, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { ArrowLeft, Clock, MailCheck, WifiOff, XCircle } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import { AUTH_CARD_CLASS, AUTH_LINK_CLASS, AuthFrame, NoticeBox, type Notice } from '@/features/auth/auth-frame'
import { AuthInput } from '@/features/auth/auth-input'
import { formatWait, useRetryLock } from '@/features/auth/auth-retry'
import { api, describeError } from '@/lib/api'

const schema = z.object({
  email: z.string().trim().min(1, 'Enter your email address').email('Enter a valid email address'),
})

type Values = z.infer<typeof schema>

/** "Forgot password?": a link to set a new one goes to the account's email. */
export function ForgotPasswordPage() {
  const id = useId()
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const { secondsLeft, locked, lock } = useRetryLock(useCallback(() => setNotice(null), []))
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: '' } })

  const send = useMutation({
    mutationFn: async (values: Values) => {
      await api.get('/auth/csrf')
      return (await api.post<{ message: string }>('/auth/password/forgot', values)).data
    },
    onSuccess: (_, values) => setSentTo(values.email),
    onError: (error) => {
      const { status, message, fieldErrors } = describeError(error)
      if (status === 429) {
        lock(error)
        setNotice({ tone: 'warning', icon: Clock, text: 'Too many tries. Wait a minute, then try again.' })
      } else if (fieldErrors.email) {
        form.setError('email', { message: fieldErrors.email }, { shouldFocus: true })
      } else if (status === null) {
        setNotice({ tone: 'warning', icon: WifiOff, text: 'Can’t reach the server. Check the internet connection and try again.' })
      } else {
        setNotice({ tone: 'danger', icon: XCircle, text: message })
      }
    },
  })

  const onSubmit = form.handleSubmit((values) => {
    setNotice(null)
    send.mutate(values)
  })

  const back = (
    <Link to="/login" className={`${AUTH_LINK_CLASS} inline-flex items-center gap-1.5 text-body`}>
      <ArrowLeft className="size-4" aria-hidden />
      Back to sign in
    </Link>
  )

  if (sentTo) {
    return (
      <AuthFrame footer={back}>
        <div className={AUTH_CARD_CLASS} role="status">
          <span className="flex size-11 items-center justify-center rounded-full bg-success-soft text-success">
            <MailCheck className="size-5" aria-hidden />
          </span>
          <div className="grid gap-1">
            <h1 className="text-display font-semibold tracking-tight text-ink">Check your email</h1>
            <p className="text-body text-ink-muted">
              We sent a link to <strong className="font-semibold text-ink">{sentTo}</strong>. Open it to choose a new password. The link works for 60 minutes.
            </p>
          </div>
          <p className="text-meta text-ink-soft">
            Nothing after a few minutes? Look in the spam folder, or{' '}
            <button type="button" className={AUTH_LINK_CLASS} onClick={() => setSentTo(null)}>
              try again
            </button>
            .
          </p>
        </div>
      </AuthFrame>
    )
  }

  const busy = send.isPending

  return (
    <AuthFrame footer={back}>
      <form onSubmit={onSubmit} noValidate className={AUTH_CARD_CLASS} aria-labelledby={`${id}-title`}>
        <div className="grid gap-1">
          <h1 id={`${id}-title`} className="text-display font-semibold tracking-tight text-ink">
            Forgot password?
          </h1>
          <p className="text-body text-ink-muted">Enter the email address of your account and we’ll send a link to choose a new password.</p>
        </div>

        {notice && <NoticeBox notice={notice} />}

        <AuthInput
          label="Email"
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          autoFocus
          placeholder="you@company.co.tz"
          readOnly={busy}
          error={form.formState.errors.email?.message}
          {...form.register('email')}
        />

        <Button type="submit" className="h-10 w-full text-emphasis font-semibold" disabled={busy || locked}>
          {locked ? `Try again in ${formatWait(secondsLeft)}` : busy ? 'Sending…' : 'Send the link'}
        </Button>
      </form>
    </AuthFrame>
  )
}
