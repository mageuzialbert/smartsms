import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Clock, MailCheck, MailWarning, XCircle } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { AUTH_CARD_CLASS, AUTH_LINK_CLASS, AuthFrame, NoticeBox, type Notice } from '@/features/auth/auth-frame'
import { sessionQueryKey, useLogout } from '@/features/auth/session'
import { api, describeError } from '@/lib/api'
import type { Session } from '@/types/api'

/**
 * A customer whose email address is not confirmed yet sees only this, as the
 * classic pages do ('verified' middleware): the link is in their inbox.
 */
export function VerifyEmailPage({ session }: { session: Session }) {
  const queryClient = useQueryClient()
  const logout = useLogout()
  const [notice, setNotice] = useState<Notice | null>(null)

  const resend = useMutation({
    mutationFn: async () => (await api.post<{ message: string }>('/auth/email/resend')).data,
    onSuccess: (result) => setNotice({ tone: 'success', icon: MailCheck, text: result.message }),
    onError: (error) => {
      const { status, message } = describeError(error)
      setNotice(
        status === 429
          ? { tone: 'warning', icon: Clock, text: 'A link was sent a moment ago. Wait a minute before asking for another.' }
          : { tone: 'danger', icon: XCircle, text: message },
      )
    },
  })

  const recheck = useMutation({
    mutationFn: () => queryClient.refetchQueries({ queryKey: sessionQueryKey }),
    onSuccess: () => {
      const next = queryClient.getQueryData<Session | null>(sessionQueryKey)
      if (next && !next.email_verified) {
        setNotice({ tone: 'info', icon: MailWarning, text: 'The address is not confirmed yet. Open the link in the email first.' })
      }
    },
  })

  return (
    <AuthFrame
      footer={
        <p className="text-body text-ink-muted">
          Wrong account?{' '}
          <button type="button" className={AUTH_LINK_CLASS} onClick={() => logout.mutate()}>
            Sign out
          </button>
        </p>
      }
    >
      <div className={AUTH_CARD_CLASS}>
        <span className="flex size-11 items-center justify-center rounded-full bg-info-soft text-info">
          <MailCheck className="size-5" aria-hidden />
        </span>
        <div className="grid gap-1">
          <h1 className="text-display font-semibold tracking-tight text-ink">Confirm your email</h1>
          <p className="text-body text-ink-muted">
            We sent a link to <strong className="font-semibold text-ink">{session.user.email}</strong>. Open it to finish setting up your account, then come back here.
          </p>
        </div>

        {notice && <NoticeBox notice={notice} />}

        <div className="grid gap-2">
          <Button className="h-10 w-full text-emphasis font-semibold" disabled={recheck.isPending} onClick={() => recheck.mutate()}>
            {recheck.isPending ? 'Checking…' : 'I’ve confirmed it'}
          </Button>
          <Button variant="outline" className="h-10 w-full" disabled={resend.isPending} onClick={() => resend.mutate()}>
            {resend.isPending ? 'Sending…' : 'Send the link again'}
          </Button>
        </div>
        <p className="text-meta text-ink-soft">Nothing after a few minutes? Look in the spam folder.</p>
      </div>
    </AuthFrame>
  )
}
