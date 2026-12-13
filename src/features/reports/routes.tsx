import type { RouteObject } from 'react-router'

import { RequirePermission } from '@/features/auth/require-permission'

/** Reports: analyze, message lists and campaigns. Paths mirror the Blade ones. */
export const reportRoutes: RouteObject[] = [
  {
    path: 'reports',
    element: <RequirePermission permissions={['view_reports']} />,
    children: [
      { path: 'analyze', handle: { crumb: 'Analyze' }, lazy: async () => ({ Component: (await import('./analyze-page')).AnalyzePage }) },
      { path: 'all', handle: { crumb: 'All messages' }, lazy: async () => ({ Component: (await import('./messages-page')).MessagesPage }) },
      {
        path: 'sent',
        handle: { crumb: 'Sent' },
        lazy: async () => {
          const { MessagesPage } = await import('./messages-page')
          return { Component: () => <MessagesPage direction="outgoing" /> }
        },
      },
      {
        path: 'received',
        handle: { crumb: 'Received' },
        lazy: async () => {
          const { MessagesPage } = await import('./messages-page')
          return { Component: () => <MessagesPage direction="incoming" /> }
        },
      },
      {
        path: 'campaigns',
        handle: { crumb: 'Campaigns' },
        children: [
          { index: true, lazy: async () => ({ Component: (await import('./campaigns-page')).CampaignsPage }) },
          { path: ':uid/overview', handle: { crumb: 'Overview' }, lazy: async () => ({ Component: (await import('./campaign-overview-page')).CampaignOverviewPage }) },
          { path: ':uid/edit', handle: { crumb: 'Edit' }, lazy: async () => ({ Component: (await import('./campaign-edit-page')).CampaignEditPage }) },
        ],
      },
    ],
  },
]
