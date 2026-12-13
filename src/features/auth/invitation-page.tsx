import { useId, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { ArrowLeft, LinkIcon, WifiOff, XCircle } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import type { z } from 'zod'

import { FullPageSpinner } from '@/components/states'
import { Button } from '@/components/ui/button'
import { AUTH_CARD_CLASS, AUTH_LINK_CLASS, AuthFrame, NoticeBox, type Notice } from '@/features/auth/auth-frame'
import { AuthInput, AuthPasswordInput } from '@/features/auth/auth-input'
import { newPasswordSchema, PASSWORD_MIN } from '@/features/auth/password-rules'
import { useStartSession } from '@/features/auth/session'
import { api, describeError } from '@/lib/api'
import type { Session } from '@/types/api'

type Values = z.infer<typeof newPasswordSchema>

interface Invitation {
  first_name: string
  email: string
  /** The main account's name. */
  company: string | null
}

/** A sub-account opens its invitation email: it chooses a password and is signed in. */
export function InvitationPage() {
  const id = useId()
  const navigate = useNavigate()
  const startSession = useStartSession()
  const { token = '' } = useParams()
  const [notice, setNotice] = useState<Notice | null>(null)
  const form = useForm<Values>({ resolver: zodResolver(newPasswordSchema), defaultValues: { password: '', password_confirmation: '' } })

  const invitation = useQuery({
    queryKey: ['auth', 'invitation', token],
    queryFn: async () => (await api.get<Invitation>(`/auth/invitation/${encodeURIComponent(token)}`)).data,
    retry: false,
  })

  const accept = useMutation({
    mutationFn: async (values: Values) => {
      await api.get('/auth/csrf')
      return (await api.post<{ message: string; session: Session }>(`/auth/invitation/${encodeURIComponent(token)}`, values)).data
    },
    onSuccess: (result) => {
      startSession(result.session)
      navigate('/', { replace: true })
    },
    onError: (error) => {
      const { status, message, fieldErrors } = describeError(error)
      if (fieldErrors.password) {
        form.setError('password', { message: fieldErrors.password }, { shouldFocus: true })
      } else if (status === 429) {
        setNotice({ tone: 'warning', icon: XCircle, text: 'Too many tries. Wait a minute, then try again.' })
      } else if (status === null) {
        setNotice({ tone: 'warning', icon: WifiOff, text: 'Can’t reach the server. Check the internet connection and try again.' })
      } else {
        setNotice({ tone: 'danger', icon: XCircle, text: message })
      }
    },
  })

  const back = (
    <Link to="/login" className={`${AUTH_LINK_CLASS} inline-flex items-center gap-1.5 text-body`}>
      <ArrowLeft className="size-4" aria-hidden />
      Go to sign in
    </Link>
  )

  if (invitation.isPending) return <FullPageSpinner />

  if (invitation.error) {
    const missing = isAxiosError(invitation.error) && invitation.error.response?.status === 404
    return (
      <AuthFrame footer={back}>
        <div className={AUTH_CARD_CLASS}>
          <span className="flex size-11 items-center justify-center rounded-full bg-raised text-ink-muted">
            <LinkIcon className="size-5" aria-hidden />
          </span>
          <div className="grid gap-1">
            <h1 className="text-display font-semibold tracking-tight text-ink">{missing ? 'This invitation no longer works' : 'Could not open the invitation'}</h1>
            <p className="text-body text-ink-muted">
              {missing
                ? 'It was already accepted, or it was cancelled. If you set your password before, sign in. Otherwise ask the account owner to invite you again.'
                : describeError(invitation.error).message}
            </p>
          </div>
        </div>
      </AuthFrame>
    )
  }

  const { first_name, email, company } = invitation.data
  const busy = accept.isPending
  const { errors } = form.formState

  return (
    <AuthFrame footer={back}>
      <form onSubmit={form.handleSubmit((values) => accept.mutate(values))} noValidate className={AUTH_CARD_CLASS} aria-labelledby={`${id}-title`}>
        <div className="grid gap-1">
          <h1 id={`${id}-title`} className="text-display font-semibold tracking-tight text-ink">
            Welcome, {first_name}
          </h1>
          <p className="text-body text-ink-muted">
            {company ? (
              <>
                You were invited to work on <strong className="font-semibold text-ink">{company}</strong>’s account.
              </>
            ) : (
              'You were invited to work on a team account.'
            )}{' '}
            Choose a password to finish.
          </p>
        </div>

        {notice && <NoticeBox notice={notice} />}

        <AuthInput label="Email" type="email" value={email} readOnly autoComplete="username" className="bg-raised text-ink-muted" />
        <AuthPasswordInput
          label="Password"
          autoComplete="new-password"
          autoFocus
          readOnly={busy}
          hint={`At least ${PASSWORD_MIN} characters.`}
          error={errors.password?.message}
          {...form.register('password')}
        />
        <AuthPasswordInput
          label="Password again"
          autoComplete="new-password"
          readOnly={busy}
          error={errors.password_confirmation?.message}
          {...form.register('password_confirmation')}
        />

        <Button type="submit" className="h-10 w-full text-emphasis font-semibold" disabled={busy}>
          {busy ? 'Saving…' : 'Set password and sign in'}
        </Button>
      </form>
    </AuthFrame>
  )
}
