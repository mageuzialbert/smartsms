import { Navigate, Outlet, useLocation } from 'react-router'

import { ErrorState, FullPageMessage, FullPageSpinner } from '@/components/states'
import { SessionContext, useSessionQuery } from '@/features/auth/session'
import { VerifyEmailPage } from '@/features/auth/verify-email-page'

/** Renders child routes for signed-in users; sends everyone else to /login. */
export function RequireAuth() {
  const { data: session, isPending, error, refetch } = useSessionQuery()
  const location = useLocation()

  if (isPending) {
    return <FullPageSpinner />
  }

  if (error) {
    return (
      <FullPageMessage>
        <ErrorState error={error} onRetry={() => void refetch()} />
      </FullPageMessage>
    )
  }

  if (!session) {
    return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />
  }

  // Customers confirm their email address first, as on the classic pages.
  if (session.active_portal === 'customer' && session.email_verified === false) {
    return <VerifyEmailPage session={session} />
  }

  return (
    <SessionContext.Provider value={session}>
      <Outlet />
    </SessionContext.Provider>
  )
}
