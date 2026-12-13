import type { RouteObject } from 'react-router'

import { RequirePermission } from '@/features/auth/require-permission'

import { CHANNELS, MODES, type Channel, type Mode } from './api'

const PERMISSION: Record<Mode, string> = { quick: 'quick_send', campaign: 'campaign_builder', file: 'bulk_messages' }

/** /{channel}/quick-send, /campaign-builder and /import for every channel. */
export const composeRoutes: RouteObject[] = (Object.keys(CHANNELS) as Channel[]).map((channel) => ({
  path: channel,
  children: (Object.keys(MODES) as Mode[]).map((mode) => ({
    element: <RequirePermission permissions={[`${channel}_${PERMISSION[mode]}`]} />,
    children: [
      {
        path: MODES[mode].path,
        handle: { crumb: MODES[mode].title },
        lazy: async () => {
          const { ComposerPage } = await import('./composer-page')
          return { Component: () => <ComposerPage channel={channel} mode={mode} /> }
        },
      },
    ],
  })),
}))
