import type { RouteObject } from 'react-router'

import { RequirePermission } from '@/features/auth/require-permission'

/** Contacts (/contacts…) and blacklist (/blacklists…) screens, lazy-loaded. Paths mirror the Blade ones. */
export const contactRoutes: RouteObject[] = [
  {
    path: 'contacts',
    children: [
      {
        element: <RequirePermission permissions={['view_contact_group']} />,
        children: [
          { index: true, lazy: async () => ({ Component: (await import('./groups-page')).GroupsPage }) },
          { path: ':uid/show', handle: { crumb: 'Group' }, lazy: async () => ({ Component: (await import('./group-page')).GroupPage }) },
        ],
      },
      {
        element: <RequirePermission permissions={['create_contact_group']} />,
        children: [{ path: 'create', handle: { crumb: 'New group' }, lazy: async () => ({ Component: (await import('./group-create-page')).GroupCreatePage }) }],
      },
      {
        element: <RequirePermission permissions={['create_contact']} />,
        children: [
          { path: ':uid/create', handle: { crumb: 'Add contact' }, lazy: async () => ({ Component: (await import('./contact-form-page')).ContactFormPage }) },
          {
            path: ':uid/import',
            handle: { crumb: 'Import contacts' },
            lazy: async () => {
              const { ImportPage } = await import('./import-page')
              return { Component: () => <ImportPage mode="file" /> }
            },
          },
          {
            path: ':uid/paste-text',
            handle: { crumb: 'Paste numbers' },
            lazy: async () => {
              const { ImportPage } = await import('./import-page')
              return { Component: () => <ImportPage mode="paste" /> }
            },
          },
        ],
      },
      {
        element: <RequirePermission permissions={['update_contact']} />,
        children: [{ path: ':uid/edit', handle: { crumb: 'Edit contact' }, lazy: async () => ({ Component: (await import('./contact-form-page')).ContactFormPage }) }],
      },
    ],
  },
  {
    path: 'blacklists',
    children: [
      {
        element: <RequirePermission permissions={['view_blacklist']} />,
        children: [{ index: true, lazy: async () => ({ Component: (await import('@/features/blacklist/blacklist-page')).BlacklistPage }) }],
      },
      {
        element: <RequirePermission permissions={['create_blacklist']} />,
        children: [
          { path: 'create', handle: { crumb: 'Add numbers' }, lazy: async () => ({ Component: (await import('@/features/blacklist/blacklist-create-page')).BlacklistCreatePage }) },
        ],
      },
    ],
  },
]
