import type { RouteObject } from 'react-router'

import { RequirePermission } from '@/features/auth/require-permission'

/** Developers: API token and settings, and the two API documents. Paths mirror the Blade ones. */
export const developerRoutes: RouteObject[] = [
  {
    path: 'developers',
    element: <RequirePermission permissions={['developers']} />,
    children: [
      { index: true, lazy: async () => ({ Component: (await import('./developers-page')).DevelopersPage }) },
      {
        path: 'docs',
        handle: { crumb: 'API docs' },
        lazy: async () => {
          const { DocsPage } = await import('./docs-page')
          return { Component: () => <DocsPage kind="api" /> }
        },
      },
      {
        path: 'http-docs',
        handle: { crumb: 'HTTP docs' },
        lazy: async () => {
          const { DocsPage } = await import('./docs-page')
          return { Component: () => <DocsPage kind="http" /> }
        },
      },
    ],
  },
]
