import type { RouteObject } from 'react-router'

import { RequirePermission } from '@/features/auth/require-permission'

/** Automations: the list, the type picker, the birthday form and an automation's overview. Paths mirror the Blade ones. */
export const automationRoutes: RouteObject[] = [
  {
    path: 'automations',
    element: <RequirePermission permissions={['automations']} />,
    handle: { crumb: 'Automations' },
    children: [
      { index: true, lazy: async () => ({ Component: (await import('./automations-page')).AutomationsPage }) },
      { path: 'create', handle: { crumb: 'New automation' }, lazy: async () => ({ Component: (await import('./automation-create-page')).AutomationCreatePage }) },
      { path: 'say-happy-birthday', handle: { crumb: 'Say happy birthday' }, lazy: async () => ({ Component: (await import('./birthday-page')).BirthdayPage }) },
      { path: ':uid/show', handle: { crumb: 'Overview' }, lazy: async () => ({ Component: (await import('./automation-overview-page')).AutomationOverviewPage }) },
    ],
  },
]
