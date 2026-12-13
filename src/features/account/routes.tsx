import type { RouteObject } from 'react-router'

import { RequirePermission } from '@/features/auth/require-permission'

/** The customer's own account: profile tabs, announcements and sub-accounts. Paths mirror the Blade ones. */
export const accountRoutes: RouteObject[] = [
  {
    element: <RequirePermission permissions={['access_backend']} />,
    children: [
      { path: 'account', handle: { crumb: 'My profile' }, lazy: async () => ({ Component: (await import('./account-page')).AccountPage }) },
      {
        path: 'announcements',
        children: [
          { index: true, lazy: async () => ({ Component: (await import('./announcements-page')).AnnouncementsPage }) },
          { path: ':uid', handle: { crumb: 'Announcement' }, lazy: async () => ({ Component: (await import('./announcements-page')).AnnouncementPage }) },
        ],
      },
      {
        path: 'sub-accounts',
        children: [
          { index: true, lazy: async () => ({ Component: (await import('./sub-accounts-page')).SubAccountsPage }) },
          { path: 'create', handle: { crumb: 'New sub-account' }, lazy: async () => ({ Component: (await import('./sub-account-form-page')).SubAccountFormPage }) },
          { path: ':uid/show', handle: { crumb: 'Edit' }, lazy: async () => ({ Component: (await import('./sub-account-form-page')).SubAccountFormPage }) },
        ],
      },
    ],
  },
]
