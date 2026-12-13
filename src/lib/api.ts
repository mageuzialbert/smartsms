import axios, { isAxiosError, type InternalAxiosRequestConfig } from 'axios'

/**
 * HTTP client for the Laravel API (routes/spa.php).
 *
 * Authentication is the Laravel session cookie. Laravel also sets an
 * XSRF-TOKEN cookie, which axios copies into the X-XSRF-TOKEN header on
 * every request. X-Requested-With marks requests as AJAX, which some of the
 * shared backend code checks.
 */
export const api = axios.create({
  baseURL: `${import.meta.env.VITE_API_BASE_URL ?? ''}/api/v1`,
  withCredentials: true,
  withXSRFToken: true,
  headers: {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
})

let unauthorizedHandler: (() => void) | null = null

/** Called when the session has ended (any 401 except the session check itself). */
export function onUnauthorized(handler: () => void) {
  unauthorizedHandler = handler
}

type RetriableConfig = InternalAxiosRequestConfig & { _csrfRetried?: boolean }

api.interceptors.response.use(undefined, async (error: unknown) => {
  if (isAxiosError(error) && error.config) {
    const status = error.response?.status
    const config = error.config as RetriableConfig

    // 419 = CSRF token expired. Get a fresh one and retry the request once.
    if (status === 419 && !config._csrfRetried) {
      config._csrfRetried = true
      await api.get('/auth/csrf')
      return api.request(config)
    }

    if (status === 401 && !config.url?.endsWith('/auth/me')) {
      unauthorizedHandler?.()
    }
  }

  return Promise.reject(error)
})

export interface ApiErrorInfo {
  status: number | null
  message: string
  /** First validation message per field, for 422 responses. */
  fieldErrors: Record<string, string>
}

/** Turns any thrown value into a short message suitable for the UI. */
export function describeError(error: unknown): ApiErrorInfo {
  if (!isAxiosError(error)) {
    return { status: null, message: 'Something went wrong.', fieldErrors: {} }
  }

  const status = error.response?.status ?? null
  const body = error.response?.data as { message?: string; errors?: Record<string, string[]> } | undefined
  const fieldErrors = Object.fromEntries(
    Object.entries(body?.errors ?? {}).map(([field, messages]) => [field, messages[0] ?? '']),
  )

  let message: string
  if (status === null) {
    message = 'Cannot reach the server. Check your connection and try again.'
  } else if (status === 403) {
    message = 'You do not have permission to view this.'
  } else if (status === 429) {
    message = 'Too many attempts. Wait a minute and try again.'
  } else if (status === 422) {
    message = Object.values(fieldErrors)[0] ?? body?.message ?? 'Please check the form.'
  } else if (status >= 500) {
    message = 'The server had a problem. Try again in a moment.'
  } else {
    message = body?.message || 'Something went wrong.'
  }

  return { status, message, fieldErrors }
}

/**
 * The message for a toast: like describeError, but a 403 that explains
 * itself (demo mode, a quota, an expired plan) keeps the server's words.
 */
export function errorMessage(error: unknown): string {
  if (isAxiosError(error) && error.response?.status === 403) {
    const message = (error.response.data as { message?: string } | undefined)?.message
    if (message && message !== 'This action is unauthorized.' && message !== 'Unauthorized action.') return message
  }
  if (error instanceof Error && !isAxiosError(error)) return error.message
  return describeError(error).message
}
