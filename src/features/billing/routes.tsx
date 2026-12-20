import { Navigate, type RouteObject } from 'react-router'

import { RequirePermission } from '@/features/auth/require-permission'

import type { CheckoutKind } from './api'

const checkout = (kind: Exclude<CheckoutKind, 'top-up'>) => async () => {
  const { CheckoutPage } = await import('./checkout-page')
  return { Component: () => <CheckoutPage kind={kind} /> }
}

/**
 * Billing: plan, change plan, checkouts, top-up, invoices and pricing. Paths
 * mirror the Blade ones, so old links keep working.
 */
export const billingRoutes: RouteObject[] = [
  {
    element: <RequirePermission permissions={['access_backend']} />,
    children: [
      {
        path: 'subscriptions',
        handle: { crumb: 'Plan' },
        children: [
          { index: true, lazy: async () => ({ Component: (await import('./subscriptions-page')).SubscriptionsPage }) },
          { path: 'change-plan', handle: { crumb: 'Change plan' }, lazy: async () => ({ Component: (await import('./subscriptions-page')).ChangePlanPage }) },
          { path: ':uid/purchase', handle: { crumb: 'Checkout' }, lazy: checkout('plan') },
          { path: ':uid/renew', handle: { crumb: 'Renew' }, lazy: checkout('renew') },
        ],
      },
      {
        path: 'top-up',
        children: [
          { index: true, lazy: async () => ({ Component: (await import('./top-up-page')).TopUpPage }) },
          // Old two-step address: the top-up is one page now.
          { path: 'checkout', element: <Navigate to="/top-up" replace /> },
        ],
      },
      {
        path: 'invoices',
        children: [
          { index: true, lazy: async () => ({ Component: (await import('./invoices-page')).InvoicesPage }) },
          { path: ':uid', handle: { crumb: 'Invoice' }, lazy: async () => ({ Component: (await import('./invoice-page')).InvoicePage }) },
        ],
      },
      { path: 'pricing', lazy: async () => ({ Component: (await import('./pricing-page')).PricingPage }) },
    ],
  },
  {
    element: <RequirePermission permissions={['create_sender_id']} />,
    children: [{ path: 'senderid/:uid/pay', handle: { crumb: 'Checkout' }, lazy: checkout('senderid') }],
  },
  {
    element: <RequirePermission permissions={['buy_numbers']} />,
    children: [{ path: 'numbers/:uid/pay', handle: { crumb: 'Checkout' }, lazy: checkout('number') }],
  },
  {
    element: <RequirePermission permissions={['buy_keywords']} />,
    children: [{ path: 'keywords/:uid/pay', handle: { crumb: 'Checkout' }, lazy: checkout('keyword') }],
  },
]
