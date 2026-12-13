import { Loader2, LogOut, UserRoundCog } from 'lucide-react'
import { useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { useReplaceSession, useSession } from '@/features/auth/session'
import { api, errorMessage } from '@/lib/api'
import type { Session } from '@/types/api'

/** Shown while working on someone else's account ("Log in as", or a sub-account on its main account): whose, and the way back. */
export function ImpersonationBanner() {
  const session = useSession()
  const replaceSession = useReplaceSession()
  const navigate = useNavigate()
  // An admin in a customer's account, or a sub-account in its main account.
  const backTo = session.impersonated_by ?? session.sub_account_session
  const back = useMutation({
    mutationFn: async () => (await api.post<Session>('/auth/impersonation/stop')).data,
    onSuccess: async (next) => {
      await replaceSession(next)
      navigate(session.impersonated_by ? '/admin/customers' : '/', { replace: true })
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  if (!backTo) return null
  const name = [session.user.first_name, session.user.last_name].filter(Boolean).join(' ') || session.user.email

  return (
    <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-warning/25 bg-warning-soft px-4 py-2 md:px-6">
      <UserRoundCog className="size-4 shrink-0 text-warning" aria-hidden />
      <p className="min-w-0 flex-1 text-body text-ink">
        {session.impersonated_by ? (
          <>
            You are signed in as <strong>{name}</strong>. Everything you do here is done on their account.
          </>
        ) : (
          <>
            You are working on <strong>{name}</strong>’s main account, with your own permissions.
          </>
        )}
      </p>
      <Button size="sm" variant="outline" disabled={back.isPending} onClick={() => back.mutate()}>
        {back.isPending ? <Loader2 className="animate-spin" /> : <LogOut />}
        Back to {backTo}
      </Button>
    </div>
  )
}
