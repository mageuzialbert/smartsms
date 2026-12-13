import { createContext, useContext } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'

import { api } from '@/lib/api'
import type { Session } from '@/types/api'

export const sessionQueryKey = ['session'] as const

/** The signed-in session, or null when nobody is signed in. */
async function fetchSession(): Promise<Session | null> {
  try {
    const { data } = await api.get<Session>('/auth/me')
    return data
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 401) {
      return null
    }
    throw error
  }
}

export function useSessionQuery() {
  return useQuery({
    queryKey: sessionQueryKey,
    queryFn: fetchSession,
    staleTime: 5 * 60_000,
    retry: false,
  })
}

/**
 * True after the server ended a session the app was using (expired, signed
 * out elsewhere), so the sign-in page can say why it is showing. Cleared by
 * the next sign-in; a deliberate sign-out never sets it.
 */
let sessionEnded = false

export function noteSessionEnded() {
  sessionEnded = true
}

export function wasSessionEnded() {
  return sessionEnded
}

export interface LoginOptions {
  /** Show "Create one" (config account.can_register). */
  allow_registration: boolean
}

/** What the sign-in page offers besides the form; the links stay hidden until it loads. */
export function useLoginOptions() {
  return useQuery({
    queryKey: ['auth', 'login-options'],
    queryFn: async () => (await api.get<LoginOptions>('/auth/login-options')).data,
    staleTime: Infinity,
  })
}

export interface LoginValues {
  email: string
  password: string
  remember: boolean
}

/** Where the two-step sign-in code went and until when it works. */
export interface TwoFactorDetails {
  /** The email address, partly hidden ("cu••••@demo.test"). */
  sent_to: string
  expires_at: string | null
}

/** The password was right and the account uses two-step sign-in: a code is on its way. */
export interface TwoFactorStep {
  two_factor: TwoFactorDetails
}

export function isTwoFactorStep(result: Session | TwoFactorStep): result is TwoFactorStep {
  return 'two_factor' in result
}

export const twoFactorQueryKey = ['auth', 'two-factor'] as const

/** Whether this browser is half-way through a two-step sign-in (survives a reload). */
export function useTwoFactorStatus(enabled: boolean) {
  return useQuery({
    queryKey: twoFactorQueryKey,
    queryFn: async () => (await api.get<{ pending: boolean; expired?: boolean } & Partial<TwoFactorDetails>>('/auth/two-factor')).data,
    enabled,
    staleTime: Infinity,
  })
}

export function useLogin() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (values: LoginValues) => {
      await api.get('/auth/csrf')
      const { data } = await api.post<Session | TwoFactorStep>('/auth/login', values)
      return data
    },
    onSuccess: (result) => {
      sessionEnded = false
      if (!isTwoFactorStep(result)) {
        queryClient.setQueryData(sessionQueryKey, result)
      }
    },
  })
}

/** Signed in by a step other than the password form (code, new account, invitation). */
export function useStartSession() {
  const queryClient = useQueryClient()
  return (session: Session) => {
    sessionEnded = false
    queryClient.removeQueries({ queryKey: twoFactorQueryKey })
    queryClient.setQueryData(sessionQueryKey, session)
  }
}

export function useLogout() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => api.post('/auth/logout'),
    onSettled: () => {
      queryClient.clear()
      queryClient.setQueryData(sessionQueryKey, null)
    },
  })
}

/**
 * After the server changed who is signed in or which portal is open (log in
 * as a customer, back to admin, switch portal): drop every cached screen and
 * use the new session. Pass the session when the response carries it.
 */
export function useReplaceSession() {
  const queryClient = useQueryClient()
  return async (next?: Session | null) => {
    const session = next === undefined ? await fetchSession() : next
    queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== sessionQueryKey[0] })
    queryClient.setQueryData(sessionQueryKey, session)
  }
}

export const SessionContext = createContext<Session | null>(null)

/** The current session. Only valid inside <RequireAuth>. */
export function useSession(): Session {
  const session = useContext(SessionContext)
  if (!session) {
    throw new Error('useSession() used outside <RequireAuth>')
  }
  return session
}

/**
 * Full URL of a page in the classic (Blade) app, e.g. classicUrl(session, '/reports/all').
 * In development the app runs on the Vite server, so the server's own idea of
 * its address (the proxy's) is overridden with VITE_CLASSIC_URL.
 */
export function classicUrl(session: Pick<Session, 'app'>, path: string): string {
  const base = import.meta.env.VITE_CLASSIC_URL || session.app.classic_base_url
  return `${base.replace(/\/$/, '')}/${path.replace(/^\//, '')}`
}
