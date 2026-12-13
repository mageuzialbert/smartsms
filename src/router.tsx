import { createBrowserRouter } from 'react-router'

import { AppShell } from '@/components/layout/app-shell'
import { FullPageSpinner } from '@/components/states'
import { RequireAuth } from '@/features/auth/require-auth'
import { composeRoutes } from '@/features/compose/routes'
import { contactRoutes } from '@/features/contacts/routes'
import { developerRoutes } from '@/features/developers/routes'
import { accountRoutes } from '@/features/account/routes'
import { adminRoutes } from '@/features/admin/routes'
import { automationRoutes } from '@/features/automations/routes'
import { billingRoutes } from '@/features/billing/routes'
import { chatBoxRoutes } from '@/features/chat-box/routes'
import { reportRoutes } from '@/features/reports/routes'
import { sendingRoutes } from '@/features/sending/routes'
import { NotBuiltPage } from '@/pages/not-built-page'
import { RouteErrorPage } from '@/pages/route-error-page'

/**
 * Routes. Rebuilt screens are lazy-loaded so the sign-in page stays small.
 * Every other path inside the shell shows the "not rebuilt yet" page for its
 * menu entry (or "page not found" for unknown paths). Paths mirror the
 * classic Blade ones (e.g. /contacts, /admin/customers).
 */
const BASENAME = import.meta.env.BASE_URL.replace(/\/$/, '') || '/'

export const router = createBrowserRouter(
  [
    {
      // Shown while the first lazy-loaded screen downloads.
      HydrateFallback: FullPageSpinner,
      ErrorBoundary: RouteErrorPage,
      children: [
        {
          path: '/login',
          lazy: async () => ({ Component: (await import('@/features/auth/login-page')).LoginPage }),
        },
        // Signed-out pages; the paths are the classic ones, so emailed links work on either app.
        {
          path: '/password/reset',
          lazy: async () => ({ Component: (await import('@/features/auth/forgot-password-page')).ForgotPasswordPage }),
        },
        {
          path: '/password/reset/:token',
          lazy: async () => ({ Component: (await import('@/features/auth/reset-password-page')).ResetPasswordPage }),
        },
        {
          path: '/register',
          lazy: async () => ({ Component: (await import('@/features/auth/register-page')).RegisterPage }),
        },
        {
          path: '/invitation/:token',
          lazy: async () => ({ Component: (await import('@/features/auth/invitation-page')).InvitationPage }),
        },
        {
          // The classic invitation path, for emails sent before SPA_URL was set up.
          path: '/sub-account/accept/:token',
          lazy: async () => ({ Component: (await import('@/features/auth/invitation-page')).InvitationPage }),
        },
        {
          element: <RequireAuth />,
          children: [
            {
              element: <AppShell />,
              children: [
                {
                  // A screen that crashes or fails to load is replaced inside the shell.
                  ErrorBoundary: RouteErrorPage,
                  children: [
                    {
                      index: true,
                      lazy: async () => ({ Component: (await import('@/features/dashboard/dashboard-page')).DashboardPage }),
                    },
                    ...contactRoutes,
                    ...sendingRoutes,
                    ...composeRoutes,
                    ...reportRoutes,
                    ...chatBoxRoutes,
                    ...automationRoutes,
                    ...billingRoutes,
                    ...accountRoutes,
                    ...developerRoutes,
                    ...adminRoutes,
                    { path: '*', element: <NotBuiltPage /> },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
  { basename: BASENAME },
)
