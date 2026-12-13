import { useCallback, useId, useState, type FormEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { Clock, KeyRound, MailCheck, WifiOff } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { AUTH_CARD_CLASS, AUTH_LINK_CLASS, NoticeBox, type Notice } from '@/features/auth/auth-frame'
import { formatWait, useRetryLock } from '@/features/auth/auth-retry'
import { useStartSession, type TwoFactorDetails } from '@/features/auth/session'
import { api, describeError } from '@/lib/api'
import { formatTime } from '@/lib/format'
import type { Session } from '@/types/api'

const CODE_LENGTH = 6

/**
 * Second step of signing in for accounts with two-step sign-in: the 6-digit
 * code that was emailed, or one of the account's backup codes.
 */
export function TwoStepForm({
  details,
  onCancel,
  onExpired,
}: {
  details: TwoFactorDetails
  /** "Use another account": the half-done sign-in is dropped. */
  onCancel: () => void
  /** The code ran out; the person signs in again. */
  onExpired: () => void
}) {
  const id = useId()
  const startSession = useStartSession()
  const [code, setCode] = useState('')
  const [backup, setBackup] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [expiresAt, setExpiresAt] = useState(details.expires_at)
  const { secondsLeft, locked, lock } = useRetryLock(useCallback(() => setNotice(null), []))

  const verify = useMutation({
    mutationFn: async (value: string) => (await api.post<Session>('/auth/two-factor', { code: value, backup })).data,
    onSuccess: (session) => startSession(session),
    onError: (failure) => {
      const { status, message, fieldErrors } = describeError(failure)
      const reason = isAxiosError(failure) ? (failure.response?.data as { reason?: string } | undefined)?.reason : undefined
      if (reason === 'expired' || status === 401) {
        onExpired()
      } else if (status === 429) {
        lock(failure)
        setNotice({ tone: 'warning', icon: Clock, text: 'Too many tries. Wait a minute, then try again.' })
      } else if (fieldErrors.code) {
        setError(backup ? 'That backup code is not right. Check it and try again.' : 'That code is not right. Check the latest email and try again.')
        setCode('')
      } else if (status === null) {
        setNotice({ tone: 'warning', icon: WifiOff, text: 'Can’t reach the server. Check the internet connection and try again.' })
      } else {
        setError(message)
      }
    },
  })

  const resend = useMutation({
    mutationFn: async () => (await api.post<{ message: string } & TwoFactorDetails>('/auth/two-factor/resend')).data,
    onSuccess: (sent) => {
      setExpiresAt(sent.expires_at)
      setError(null)
      setCode('')
      setNotice({ tone: 'success', icon: MailCheck, text: `A new code is on its way to ${sent.sent_to}. Earlier codes no longer work.` })
    },
    onError: (failure) => {
      const { status, message } = describeError(failure)
      if (status === 401) {
        onExpired()
      } else if (status === 429) {
        lock(failure)
        setNotice({ tone: 'warning', icon: Clock, text: 'A code was sent a moment ago. Wait a minute before asking for another.' })
      } else {
        setNotice({ tone: 'danger', icon: KeyRound, text: message })
      }
    },
  })

  const submit = (value: string) => {
    if (value.length !== CODE_LENGTH) {
      setError(`Enter all ${CODE_LENGTH} digits.`)
      return
    }
    setError(null)
    setNotice(null)
    verify.mutate(value)
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    submit(code)
  }

  const onChange = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, CODE_LENGTH)
    setCode(digits)
    setError(null)
    // A pasted or autofilled code (several digits at once) goes straight in.
    if (digits.length === CODE_LENGTH && digits.length - code.length > 1) {
      submit(digits)
    }
  }

  const switchMode = () => {
    setBackup((value) => !value)
    setCode('')
    setError(null)
    window.requestAnimationFrame(() => document.getElementById(`${id}-code`)?.focus())
  }

  const busy = verify.isPending

  return (
    <form onSubmit={onSubmit} noValidate className={AUTH_CARD_CLASS} aria-labelledby={`${id}-title`}>
      <div className="grid gap-1">
        <h1 id={`${id}-title`} className="text-display font-semibold tracking-tight text-ink">
          {backup ? 'Use a backup code' : 'Enter the sign-in code'}
        </h1>
        <p className="text-body text-ink-muted">
          {backup ? (
            'Type one of the backup codes you saved when two-step sign-in was turned on.'
          ) : (
            <>
              We emailed a {CODE_LENGTH}-digit code to <strong className="font-semibold text-ink">{details.sent_to}</strong>
              {expiresAt ? <>. It works until {formatTime(expiresAt)}.</> : '.'}
            </>
          )}
        </p>
      </div>

      {notice && <NoticeBox notice={notice} />}

      <div className="grid gap-1.5">
        <Label htmlFor={`${id}-code`}>{backup ? 'Backup code' : 'Code'}</Label>
        <Input
          id={`${id}-code`}
          value={code}
          onChange={(event) => onChange(event.target.value)}
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          maxLength={CODE_LENGTH + 2}
          placeholder={'0'.repeat(CODE_LENGTH)}
          readOnly={busy}
          className="h-12 text-center font-mono text-title tracking-[0.5em] placeholder:text-ink-soft/50"
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-code-error` : undefined}
        />
        {error && (
          <p id={`${id}-code-error`} className="text-meta font-medium text-destructive">
            {error}
          </p>
        )}
      </div>

      <Button type="submit" className="h-10 w-full text-emphasis font-semibold" disabled={busy || locked}>
        {locked ? `Try again in ${formatWait(secondsLeft)}` : busy ? 'Checking…' : 'Continue'}
      </Button>

      <div className="grid gap-2 text-center text-body">
        {!backup && (
          <p className="text-ink-muted">
            No email?{' '}
            <button type="button" className={AUTH_LINK_CLASS} disabled={resend.isPending || locked} onClick={() => resend.mutate()}>
              {resend.isPending ? 'Sending…' : 'Send a new code'}
            </button>
          </p>
        )}
        <p>
          <button type="button" className={AUTH_LINK_CLASS} onClick={switchMode}>
            {backup ? 'Use the emailed code instead' : 'Use a backup code instead'}
          </button>
        </p>
        <p>
          <button type="button" className={`${AUTH_LINK_CLASS} text-ink-muted`} onClick={onCancel}>
            Sign in with another account
          </button>
        </p>
      </div>
    </form>
  )
}
