import type { RouteObject } from 'react-router'

import { RequirePermission } from '@/features/auth/require-permission'

/** Sending setup: sender IDs, numbers, keywords and SMS templates. Paths mirror the Blade ones; checkouts (…/pay) are in billing/routes. */
export const sendingRoutes: RouteObject[] = [
  {
    path: 'senderid',
    children: [
      {
        element: <RequirePermission permissions={['view_sender_id']} />,
        children: [{ index: true, lazy: async () => ({ Component: (await import('./sender-ids-page')).SenderIdsPage }) }],
      },
      {
        element: <RequirePermission permissions={['create_sender_id']} />,
        children: [
          { path: 'request', handle: { crumb: 'Request' }, lazy: async () => ({ Component: (await import('./sender-id-request-page')).SenderIdRequestPage }) },
        ],
      },
    ],
  },
  {
    path: 'numbers',
    children: [
      {
        element: <RequirePermission permissions={['view_numbers']} />,
        children: [{ index: true, lazy: async () => ({ Component: (await import('./numbers-page')).NumbersPage }) }],
      },
      {
        element: <RequirePermission permissions={['buy_numbers']} />,
        children: [{ path: 'buy', handle: { crumb: 'Buy' }, lazy: async () => ({ Component: (await import('./numbers-buy-page')).NumbersBuyPage }) }],
      },
    ],
  },
  {
    path: 'keywords',
    children: [
      {
        element: <RequirePermission permissions={['view_keywords']} />,
        children: [{ index: true, lazy: async () => ({ Component: (await import('./keywords-page')).KeywordsPage }) }],
      },
      {
        element: <RequirePermission permissions={['buy_keywords']} />,
        children: [{ path: 'buy', handle: { crumb: 'Buy' }, lazy: async () => ({ Component: (await import('./keywords-buy-page')).KeywordsBuyPage }) }],
      },
      {
        element: <RequirePermission permissions={['create_keywords']} />,
        children: [{ path: 'create', handle: { crumb: 'New keyword' }, lazy: async () => ({ Component: (await import('./keyword-form-page')).KeywordFormPage }) }],
      },
      {
        element: <RequirePermission permissions={['update_keywords']} />,
        children: [{ path: ':uid/show', handle: { crumb: 'Edit' }, lazy: async () => ({ Component: (await import('./keyword-form-page')).KeywordFormPage }) }],
      },
    ],
  },
  {
    path: 'templates',
    element: <RequirePermission permissions={['sms_template']} />,
    children: [
      { index: true, lazy: async () => ({ Component: (await import('./templates-page')).TemplatesPage }) },
      { path: 'create', handle: { crumb: 'New template' }, lazy: async () => ({ Component: (await import('./template-form-page')).TemplateFormPage }) },
      { path: ':uid/show', handle: { crumb: 'Edit' }, lazy: async () => ({ Component: (await import('./template-form-page')).TemplateFormPage }) },
    ],
  },
]
