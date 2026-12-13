import type { RouteObject } from 'react-router'

import { RequirePermission } from '@/features/auth/require-permission'

/** Chat box: the conversation list, one conversation, and starting a new one. */
export const chatBoxRoutes: RouteObject[] = [
  {
    path: 'chat-box',
    element: <RequirePermission permissions={['chat_box']} />,
    handle: { crumb: 'Chat box' },
    children: [
      { index: true, lazy: async () => ({ Component: (await import('./chat-box-page')).ChatBoxPage }) },
      { path: 'new', handle: { crumb: 'New conversation' }, lazy: async () => ({ Component: (await import('./chat-new-page')).ChatNewPage }) },
      { path: ':uid', lazy: async () => ({ Component: (await import('./chat-box-page')).ChatBoxPage }) },
    ],
  },
]
