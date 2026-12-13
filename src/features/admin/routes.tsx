import { Navigate, type RouteObject } from 'react-router'

import { RequirePermission } from '@/features/auth/require-permission'

/** Admin portal screens rebuilt in React. Paths mirror the Blade ones under /admin. */
/** Any of these opens the system settings page; each tab checks its own. */
const SETTINGS_PERMISSIONS = ['general settings', 'system_email settings', 'authentication settings', 'notifications settings', 'pusher settings']

export const adminRoutes: RouteObject[] = [
  {
    path: 'admin',
    children: [
      // The classic admin home address.
      { path: 'dashboard', element: <Navigate to="/" replace /> },
      {
        path: 'customers',
        element: <RequirePermission permissions={['view customer']} />,
        children: [
          { index: true, lazy: async () => ({ Component: (await import('./customers/customers-page')).CustomersPage }) },
          {
            element: <RequirePermission permissions={['create customer']} />,
            children: [
              { path: 'create', handle: { crumb: 'New customer' }, lazy: async () => ({ Component: (await import('./customers/customer-create-page')).CustomerCreatePage }) },
              { path: 'import', handle: { crumb: 'Import' }, lazy: async () => ({ Component: (await import('./customers/customer-import-page')).CustomerImportPage }) },
            ],
          },
          {
            path: ':uid/show',
            handle: { crumb: 'Customer' },
            element: <RequirePermission permissions={['edit customer']} />,
            children: [{ index: true, lazy: async () => ({ Component: (await import('./customers/customer-page')).CustomerPage }) }],
          },
        ],
      },
      {
        path: 'subscriptions',
        element: <RequirePermission permissions={['view subscription']} />,
        children: [
          { index: true, lazy: async () => ({ Component: (await import('./subscriptions/subscriptions-page')).SubscriptionsPage }) },
          {
            path: 'create',
            handle: { crumb: 'Assign a plan' },
            element: <RequirePermission permissions={['new subscription']} />,
            children: [{ index: true, lazy: async () => ({ Component: (await import('./subscriptions/subscription-create-page')).SubscriptionCreatePage }) }],
          },
          { path: ':uid/logs', handle: { crumb: 'History' }, lazy: async () => ({ Component: (await import('./subscriptions/subscription-logs-page')).SubscriptionLogsPage }) },
        ],
      },
      {
        path: 'announcements',
        element: <RequirePermission permissions={['view announcement']} />,
        children: [
          { index: true, lazy: async () => ({ Component: (await import('./announcements/announcements-page')).AdminAnnouncementsPage }) },
          {
            path: 'create',
            handle: { crumb: 'New announcement' },
            element: <RequirePermission permissions={['create announcement']} />,
            children: [{ index: true, lazy: async () => ({ Component: (await import('./announcements/announcement-form-page')).AnnouncementFormPage }) }],
          },
          {
            path: ':uid/edit',
            handle: { crumb: 'Edit' },
            element: <RequirePermission permissions={['edit announcement']} />,
            children: [{ index: true, lazy: async () => ({ Component: (await import('./announcements/announcement-form-page')).AnnouncementFormPage }) }],
          },
        ],
      },
      {
        path: 'plans',
        element: <RequirePermission permissions={['manage plans']} />,
        children: [
          { index: true, lazy: async () => ({ Component: (await import('./plans/plans-page')).PlansPage }) },
          {
            path: 'create',
            handle: { crumb: 'New plan' },
            element: <RequirePermission permissions={['create plans']} />,
            children: [{ index: true, lazy: async () => ({ Component: (await import('./plans/plan-page')).PlanCreatePage }) }],
          },
          {
            path: ':uid/show',
            handle: { crumb: 'Plan' },
            element: <RequirePermission permissions={['edit plans']} />,
            children: [{ index: true, lazy: async () => ({ Component: (await import('./plans/plan-page')).PlanPage }) }],
          },
        ],
      },
      {
        path: 'currencies',
        element: <RequirePermission permissions={['manage currencies']} />,
        children: [{ index: true, lazy: async () => ({ Component: (await import('./plans/currencies-page')).CurrenciesPage }) }],
      },
      {
        path: 'tax/settings',
        element: <RequirePermission permissions={['manage tax']} />,
        children: [{ index: true, lazy: async () => ({ Component: (await import('./plans/tax-page')).TaxPage }) }],
      },
      {
        path: 'sending-servers',
        element: <RequirePermission permissions={['view sending_servers']} />,
        children: [
          { index: true, lazy: async () => ({ Component: (await import('./sending/servers-page')).SendingServersPage }) },
          {
            element: <RequirePermission permissions={['create sending_servers']} />,
            children: [
              { path: 'select', handle: { crumb: 'Choose a gateway' }, lazy: async () => ({ Component: (await import('./sending/gateway-picker-page')).GatewayPickerPage }) },
              { path: 'create/:key', handle: { crumb: 'New server' }, lazy: async () => ({ Component: (await import('./sending/server-page')).ServerCreatePage }) },
            ],
          },
          {
            element: <RequirePermission permissions={['edit sending_servers']} />,
            children: [
              { path: ':uid/show', handle: { crumb: 'Server' }, lazy: async () => ({ Component: (await import('./sending/server-page')).ServerPage }) },
              { path: ':uid/device', handle: { crumb: 'Device' }, lazy: async () => ({ Component: (await import('./sending/device-page')).DevicePage }) },
            ],
          },
        ],
      },
      crud(
        'senderid',
        'view sender_id',
        async () => ({ Component: (await import('./sending/sender-ids-page')).AdminSenderIdsPage }),
        { permission: 'create sender_id', crumb: 'New sender ID', lazy: async () => ({ Component: (await import('./sending/sender-id-form-page')).SenderIdCreatePage }) },
        { permission: 'edit sender_id', crumb: 'Sender ID', lazy: async () => ({ Component: (await import('./sending/sender-id-form-page')).SenderIdEditPage }) },
      ),
      crud(
        'phone-numbers',
        'view phone_numbers',
        async () => ({ Component: (await import('./sending/numbers')).AdminNumbersPage }),
        { permission: 'create phone_numbers', crumb: 'New number', lazy: async () => ({ Component: (await import('./sending/numbers')).NumberCreatePage }) },
        { permission: 'edit phone_numbers', crumb: 'Number', lazy: async () => ({ Component: (await import('./sending/numbers')).NumberEditPage }) },
      ),
      crud(
        'keywords',
        'view keywords',
        async () => ({ Component: (await import('./sending/keywords')).AdminKeywordsPage }),
        { permission: 'create keywords', crumb: 'New keyword', lazy: async () => ({ Component: (await import('./sending/keywords')).KeywordCreatePage }) },
        { permission: 'edit keywords', crumb: 'Keyword', lazy: async () => ({ Component: (await import('./sending/keywords')).KeywordEditPage }) },
      ),
      crud(
        'templates',
        'view templates',
        async () => ({ Component: (await import('./sending/templates')).AdminTemplatesPage }),
        { permission: 'create templates', crumb: 'New template', lazy: async () => ({ Component: (await import('./sending/templates')).TemplateCreatePage }) },
        { permission: 'edit templates', crumb: 'Template', lazy: async () => ({ Component: (await import('./sending/templates')).TemplateEditPage }) },
      ),
      {
        path: 'tags',
        element: <RequirePermission permissions={['view tags']} />,
        children: [{ index: true, lazy: async () => ({ Component: (await import('./sending/tags-page')).TemplateTagsPage }) }],
      },
      {
        path: 'reports',
        element: <RequirePermission permissions={['view sms_history']} />,
        children: [
          { path: 'dashboard', handle: { crumb: 'Reports dashboard' }, lazy: async () => ({ Component: (await import('./reports/dashboard-page')).ReportsDashboardPage }) },
          { path: 'history', handle: { crumb: 'SMS history' }, lazy: async () => ({ Component: (await import('./reports/history-page')).SmsHistoryPage }) },
          { path: 'campaigns', handle: { crumb: 'Campaigns' }, lazy: async () => ({ Component: (await import('./reports/campaigns-page')).AdminCampaignsPage }) },
          { path: 'campaigns/:uid/overview', handle: { crumb: 'Campaign' }, lazy: async () => ({ Component: (await import('./reports/campaign-page')).AdminCampaignPage }) },
        ],
      },
      {
        path: 'invoices',
        element: <RequirePermission permissions={['view invoices']} />,
        children: [
          { index: true, lazy: async () => ({ Component: (await import('./reports/invoices-page')).AdminInvoicesPage }) },
          { path: ':uid/view', handle: { crumb: 'Invoice' }, lazy: async () => ({ Component: (await import('./reports/invoice-page')).AdminInvoicePage }) },
        ],
      },
      {
        path: 'blacklists',
        element: <RequirePermission permissions={['view blacklist']} />,
        children: [{ index: true, lazy: async () => ({ Component: (await import('./security/blacklist-page')).AdminBlacklistPage }) }],
      },
      {
        path: 'spam-word',
        element: <RequirePermission permissions={['view spam_word']} />,
        children: [{ index: true, lazy: async () => ({ Component: (await import('./security/spam-words-page')).SpamWordsPage }) }],
      },
      {
        path: 'block-senderid',
        element: <RequirePermission permissions={['view block_senderid']} />,
        children: [{ index: true, lazy: async () => ({ Component: (await import('./security/blocked-sender-ids-page')).BlockedSenderIdsPage }) }],
      },
      {
        path: 'roles',
        element: <RequirePermission permissions={['view roles']} />,
        children: [
          { index: true, lazy: async () => ({ Component: (await import('./security/roles-page')).RolesPage }) },
          {
            path: 'create',
            handle: { crumb: 'New role' },
            element: <RequirePermission permissions={['create roles']} />,
            children: [{ index: true, lazy: async () => ({ Component: (await import('./security/role-form-page')).RoleCreatePage }) }],
          },
          // Read-only for admins who cannot edit roles, or this one.
          { path: ':uid/show', handle: { crumb: 'Role' }, lazy: async () => ({ Component: (await import('./security/role-form-page')).RoleEditPage }) },
        ],
      },
      {
        path: 'administrators',
        element: <RequirePermission permissions={['view administrator']} />,
        children: [
          { index: true, lazy: async () => ({ Component: (await import('./security/administrators-page')).AdministratorsPage }) },
          {
            path: 'create',
            handle: { crumb: 'New administrator' },
            element: <RequirePermission permissions={['create administrator']} />,
            children: [{ index: true, lazy: async () => ({ Component: (await import('./security/administrator-form-page')).AdministratorCreatePage }) }],
          },
          { path: ':uid/show', handle: { crumb: 'Administrator' }, lazy: async () => ({ Component: (await import('./security/administrator-form-page')).AdministratorEditPage }) },
        ],
      },
      // A6: settings
      page('settings', SETTINGS_PERMISSIONS, async () => ({ Component: (await import('./settings/settings-page')).SettingsPage })),
      page('countries', ['general settings'], async () => ({ Component: (await import('./settings/countries-page')).CountriesPage })),
      page('ai-settings', ['manage ai_settings'], async () => ({ Component: (await import('./settings/ai-settings-page')).AiSettingsPage })),
      page('terms-of-use', ['general settings'], async () => ({ Component: (await import('./settings/legal-page')).TermsOfUsePage })),
      page('privacy-policy', ['general settings'], async () => ({ Component: (await import('./settings/legal-page')).PrivacyPolicyPage })),
      page('maintenance-mode', ['manage maintenance_mode'], async () => ({ Component: (await import('./settings/maintenance-page')).MaintenancePage })),
      page('update-application', ['manage update_application'], async () => ({ Component: (await import('./settings/update-page')).UpdateApplicationPage })),
      page('plugins', ['view plugins'], async () => ({ Component: (await import('./settings/plugins-page')).PluginsPage })),
      page('install-plugin', ['install plugins'], async () => ({ Component: (await import('./settings/install-plugin-page')).InstallPluginPage })),
      page('customizer', ['general settings'], async () => ({ Component: (await import('./settings/customizer-page')).CustomizerPage })),
      {
        path: 'languages',
        element: <RequirePermission permissions={['view languages']} />,
        children: [
          { index: true, lazy: async () => ({ Component: (await import('./settings/languages-page')).LanguagesPage }) },
          {
            path: ':code/translations',
            handle: { crumb: 'Translations' },
            element: <RequirePermission permissions={['manage languages']} />,
            children: [{ index: true, lazy: async () => ({ Component: (await import('./settings/translations-page')).TranslationsPage }) }],
          },
        ],
      },
      {
        path: 'payment-gateways',
        element: <RequirePermission permissions={['view payment_gateways']} />,
        children: [
          { index: true, lazy: async () => ({ Component: (await import('./settings/payment-gateways-page')).PaymentGatewaysPage }) },
          {
            path: ':uid/show',
            handle: { crumb: 'Gateway' },
            element: <RequirePermission permissions={['update payment_gateways']} />,
            children: [{ index: true, lazy: async () => ({ Component: (await import('./settings/payment-gateway-page')).PaymentGatewayPage }) }],
          },
        ],
      },
      {
        path: 'email-templates',
        element: <RequirePermission permissions={['view email_templates']} />,
        children: [
          { index: true, lazy: async () => ({ Component: (await import('./settings/email-templates-page')).EmailTemplatesPage }) },
          {
            path: ':uid/show',
            handle: { crumb: 'Template' },
            element: <RequirePermission permissions={['update email_templates']} />,
            children: [{ index: true, lazy: async () => ({ Component: (await import('./settings/email-template-page')).EmailTemplatePage }) }],
          },
        ],
      },
    ],
  },
]

/** A list page with create and :uid/show pages under it, each behind its own permission. */
function crud(
  path: string,
  view: string,
  list: RouteObject['lazy'],
  create: { permission: string; crumb: string; lazy: RouteObject['lazy'] },
  edit: { permission: string; crumb: string; lazy: RouteObject['lazy'] },
): RouteObject {
  return {
    path,
    element: <RequirePermission permissions={[view]} />,
    children: [
      { index: true, lazy: list },
      { path: 'create', handle: { crumb: create.crumb }, element: <RequirePermission permissions={[create.permission]} />, children: [{ index: true, lazy: create.lazy }] },
      { path: ':uid/show', handle: { crumb: edit.crumb }, element: <RequirePermission permissions={[edit.permission]} />, children: [{ index: true, lazy: edit.lazy }] },
    ],
  }
}

/** A single page behind a permission. */
function page(path: string, permissions: string[], lazy: RouteObject['lazy']): RouteObject {
  return { path, element: <RequirePermission permissions={permissions} />, children: [{ index: true, lazy }] }
}
