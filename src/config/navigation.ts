import {
  AppWindow,
  BarChart3,
  Ban,
  Code2,
  CreditCard,
  FileText,
  KeyRound,
  LayoutGrid,
  Megaphone,
  Mail,
  MessageCircle,
  MessageSquareText,
  MessagesSquare,
  Mic,
  Palette,
  Plug,
  Send,
  Settings,
  ShieldAlert,
  Smartphone,
  UserCog,
  UserPlus,
  Users,
  Workflow,
  type LucideIcon,
} from 'lucide-react'

import { canAny } from '@/lib/permissions'
import type { Portal, Session } from '@/types/api'

/**
 * Sidebar menus. Mirror Helper::menuData() in the Laravel app (one menu per
 * portal): same pages, same paths, same permission names. Admin abilities
 * use spaces ("view customer"), customer abilities underscores
 * ("view_reports"). `ready: true` marks screens already rebuilt in React;
 * the rest open a "not rebuilt yet" page that links to the classic page.
 */
export interface NavLink {
  title: string
  to: string
  /** Shown when the user has any of these permissions (the super admin has all). */
  permissions?: string[]
  ready?: boolean
  /** Hidden from sub-accounts (team members of a customer). */
  ownersOnly?: boolean
}

export interface NavSection {
  /** Stable key, used for the open/closed state and the icon colour. */
  id: string
  title: string
  icon: LucideIcon
  /** A section with `to` is a single link instead of a group. */
  to?: string
  ready?: boolean
  permissions?: string[]
  ownersOnly?: boolean
  items?: NavLink[]
}

export interface NavGroup {
  title: string
  sections: NavSection[]
}

/** Paths below are written with the default admin prefix; see classicPath(). */
const ADMIN = '/admin'

const adminNavigation: NavGroup[] = [
  {
    title: 'Overview',
    sections: [
      { id: 'dashboard', title: 'Dashboard', icon: LayoutGrid, to: '/', permissions: ['access backend'], ready: true },
      {
        id: 'reports',
        title: 'Reports',
        icon: BarChart3,
        permissions: ['view sms_history'],
        items: [
          { title: 'Reports dashboard', to: `${ADMIN}/reports/dashboard`, permissions: ['view sms_history'], ready: true },
          { title: 'SMS history', to: `${ADMIN}/reports/history`, permissions: ['view sms_history'], ready: true },
          { title: 'Campaigns', to: `${ADMIN}/reports/campaigns`, permissions: ['view sms_history'], ready: true },
        ],
      },
    ],
  },
  {
    title: 'Customers & billing',
    sections: [
      {
        id: 'customers',
        title: 'Customers',
        icon: Users,
        permissions: ['view customer', 'view subscription', 'view announcement'],
        items: [
          { title: 'Customers', to: `${ADMIN}/customers`, permissions: ['view customer'], ready: true },
          { title: 'Subscriptions', to: `${ADMIN}/subscriptions`, permissions: ['view subscription'], ready: true },
          { title: 'Announcements', to: `${ADMIN}/announcements`, permissions: ['view announcement'], ready: true },
        ],
      },
      {
        id: 'plans',
        title: 'Plans',
        icon: CreditCard,
        permissions: ['manage plans', 'manage currencies'],
        items: [
          { title: 'Plans', to: `${ADMIN}/plans`, permissions: ['manage plans'], ready: true },
          { title: 'Currencies', to: `${ADMIN}/currencies`, permissions: ['manage currencies'], ready: true },
          { title: 'Tax settings', to: `${ADMIN}/tax/settings`, permissions: ['manage tax'], ready: true },
        ],
      },
      { id: 'invoices', title: 'Invoices', icon: FileText, to: `${ADMIN}/invoices`, permissions: ['view invoices'], ready: true },
    ],
  },
  {
    title: 'Messaging',
    sections: [
      {
        id: 'sending',
        title: 'Sending',
        icon: Send,
        permissions: ['view sender_id', 'view keywords', 'view sending_servers', 'view phone_numbers', 'view tags', 'view templates'],
        items: [
          { title: 'Sending servers', to: `${ADMIN}/sending-servers`, permissions: ['view sending_servers'], ready: true },
          { title: 'Sender IDs', to: `${ADMIN}/senderid`, permissions: ['view sender_id'], ready: true },
          { title: 'Numbers', to: `${ADMIN}/phone-numbers`, permissions: ['view phone_numbers'], ready: true },
          { title: 'Keywords', to: `${ADMIN}/keywords`, permissions: ['view keywords'], ready: true },
          { title: 'Templates', to: `${ADMIN}/templates`, permissions: ['view templates'], ready: true },
          { title: 'Template tags', to: `${ADMIN}/tags`, permissions: ['view tags'], ready: true },
        ],
      },
      {
        id: 'security',
        title: 'Security',
        icon: ShieldAlert,
        permissions: ['view blacklist', 'view spam_word', 'view block_senderid'],
        items: [
          { title: 'Blacklist', to: `${ADMIN}/blacklists`, permissions: ['view blacklist'], ready: true },
          { title: 'Spam words', to: `${ADMIN}/spam-word`, permissions: ['view spam_word'], ready: true },
          { title: 'Blocked sender IDs', to: `${ADMIN}/block-senderid`, permissions: ['view block_senderid'], ready: true },
        ],
      },
    ],
  },
  {
    title: 'Platform',
    sections: [
      {
        id: 'administrators',
        title: 'Administrators',
        icon: UserCog,
        permissions: ['view administrator', 'view roles'],
        items: [
          { title: 'Administrators', to: `${ADMIN}/administrators`, permissions: ['view administrator'], ready: true },
          { title: 'Admin roles', to: `${ADMIN}/roles`, permissions: ['view roles'], ready: true },
        ],
      },
      {
        id: 'settings',
        title: 'Settings',
        icon: Settings,
        permissions: [
          'general settings',
          'system_email settings',
          'authentication settings',
          'notifications settings',
          'pusher settings',
          'view languages',
          'view payment_gateways',
          'view email_templates',
          'manage update_application',
          'manage maintenance_mode',
          'manage ai_settings',
        ],
        items: [
          { title: 'All settings', to: `${ADMIN}/settings`, permissions: ['general settings', 'system_email settings', 'authentication settings', 'notifications settings', 'pusher settings'], ready: true },
          { title: 'Countries', to: `${ADMIN}/countries`, permissions: ['general settings'], ready: true },
          { title: 'AI settings', to: `${ADMIN}/ai-settings`, permissions: ['manage ai_settings'], ready: true },
          { title: 'Languages', to: `${ADMIN}/languages`, permissions: ['view languages'], ready: true },
          { title: 'Payment gateways', to: `${ADMIN}/payment-gateways`, permissions: ['view payment_gateways'], ready: true },
          { title: 'Email templates', to: `${ADMIN}/email-templates`, permissions: ['view email_templates'], ready: true },
          { title: 'Terms of use', to: `${ADMIN}/terms-of-use`, permissions: ['general settings'], ready: true },
          { title: 'Privacy policy', to: `${ADMIN}/privacy-policy`, permissions: ['general settings'], ready: true },
          { title: 'Maintenance mode', to: `${ADMIN}/maintenance-mode`, permissions: ['manage maintenance_mode'], ready: true },
          { title: 'Update application', to: `${ADMIN}/update-application`, permissions: ['manage update_application'], ready: true },
        ],
      },
      {
        id: 'plugins',
        title: 'Plugins',
        icon: Plug,
        permissions: ['view plugins', 'install plugins', 'update plugins', 'delete plugins'],
        items: [
          { title: 'All plugins', to: `${ADMIN}/plugins`, permissions: ['view plugins'], ready: true },
          { title: 'Add plugin', to: `${ADMIN}/install-plugin`, permissions: ['install plugins'], ready: true },
        ],
      },
      { id: 'customizer', title: 'Theme customizer', icon: Palette, to: `${ADMIN}/customizer`, permissions: ['general settings'], ready: true },
    ],
  },
]

/** Quick send / campaign builder / send using file, for one channel. */
function channelItems(path: string, ability: string): NavLink[] {
  return [
    { title: 'Quick send', to: `/${path}/quick-send`, permissions: [`${ability}_quick_send`], ready: true },
    { title: 'Campaign builder', to: `/${path}/campaign-builder`, permissions: [`${ability}_campaign_builder`], ready: true },
    { title: 'Send using file', to: `/${path}/import`, permissions: [`${ability}_bulk_messages`], ready: true },
  ]
}

function channelPermissions(ability: string): string[] {
  return [`${ability}_campaign_builder`, `${ability}_quick_send`, `${ability}_bulk_messages`]
}

const customerNavigation: NavGroup[] = [
  {
    title: 'Overview',
    sections: [
      { id: 'dashboard', title: 'Dashboard', icon: LayoutGrid, to: '/', permissions: ['access_backend'], ready: true },
      {
        id: 'reports',
        title: 'Reports',
        icon: BarChart3,
        permissions: [
          'view_reports',
          'sms_campaign_builder',
          'voice_campaign_builder',
          'mms_campaign_builder',
          'whatsapp_campaign_builder',
          'otp_campaign_builder',
          'viber_campaign_builder',
        ],
        items: [
          { title: 'Analyze', to: '/reports/analyze', permissions: ['view_reports'], ready: true },
          { title: 'All messages', to: '/reports/all', permissions: ['view_reports'], ready: true },
          { title: 'Sent', to: '/reports/sent', permissions: ['view_reports'], ready: true },
          { title: 'Received', to: '/reports/received', permissions: ['view_reports'], ready: true },
          { title: 'Campaigns', to: '/reports/campaigns', permissions: ['view_reports'], ready: true },
        ],
      },
    ],
  },
  {
    title: 'Messaging',
    sections: [
      { id: 'sms', title: 'SMS', icon: MessageSquareText, permissions: channelPermissions('sms'), items: channelItems('sms', 'sms') },
      { id: 'whatsapp', title: 'WhatsApp', icon: MessageCircle, permissions: channelPermissions('whatsapp'), items: channelItems('whatsapp', 'whatsapp') },
      { id: 'voice', title: 'Voice', icon: Mic, permissions: channelPermissions('voice'), items: channelItems('voice', 'voice') },
      { id: 'mms', title: 'MMS', icon: AppWindow, permissions: channelPermissions('mms'), items: channelItems('mms', 'mms') },
      { id: 'viber', title: 'Viber', icon: Smartphone, permissions: channelPermissions('viber'), items: channelItems('viber', 'viber') },
      { id: 'otp', title: 'OTP', icon: KeyRound, permissions: channelPermissions('otp'), items: channelItems('otp', 'otp') },
      { id: 'chat-box', title: 'Chat box', icon: MessagesSquare, to: '/chat-box', permissions: ['chat_box'], ready: true },
      { id: 'automations', title: 'Automations', icon: Workflow, to: '/automations', permissions: ['automations'], ready: true },
    ],
  },
  {
    title: 'Audience',
    sections: [
      {
        id: 'contacts',
        title: 'Contacts',
        icon: Users,
        to: '/contacts',
        ready: true,
        permissions: [
          'view_contact_group',
          'create_contact_group',
          'update_contact_group',
          'delete_contact_group',
          'view_contact',
          'create_contact',
          'update_contact',
          'delete_contact',
        ],
      },
      {
        id: 'blacklist',
        title: 'Blacklist',
        icon: Ban,
        to: '/blacklists',
        ready: true,
        permissions: ['view_blacklist', 'create_blacklist', 'update_blacklist', 'delete_blacklist'],
      },
    ],
  },
  {
    title: 'Setup',
    sections: [
      {
        id: 'sending',
        title: 'Sending',
        icon: Mail,
        permissions: ['view_numbers', 'view_keywords', 'view_sender_id', 'sms_template'],
        items: [
          { title: 'Sender IDs', to: '/senderid', permissions: ['view_sender_id'], ready: true },
          { title: 'Numbers', to: '/numbers', permissions: ['view_numbers'], ready: true },
          { title: 'Keywords', to: '/keywords', permissions: ['view_keywords'], ready: true },
          { title: 'SMS templates', to: '/templates', permissions: ['sms_template'], ready: true },
        ],
      },
      { id: 'developers', title: 'Developers', icon: Code2, to: '/developers', permissions: ['developers'], ready: true },
    ],
  },
  {
    title: 'Account',
    sections: [
      {
        id: 'billing',
        title: 'Billing',
        icon: CreditCard,
        permissions: ['access_backend'],
        ownersOnly: true,
        items: [
          { title: 'Plan', to: '/subscriptions', permissions: ['access_backend'], ready: true },
          { title: 'Top up', to: '/top-up', permissions: ['access_backend'], ready: true },
          { title: 'Invoices', to: '/invoices', permissions: ['access_backend'], ready: true },
          { title: 'Pricing', to: '/pricing', permissions: ['access_backend'], ready: true },
        ],
      },
      { id: 'sub-accounts', title: 'Sub-accounts', icon: UserPlus, to: '/sub-accounts', permissions: ['access_backend'], ownersOnly: true, ready: true },
      { id: 'announcements', title: 'Announcements', icon: Megaphone, to: '/announcements', permissions: ['access_backend'], ready: true },
    ],
  },
]

/** One colour per section icon, so a section is found by colour as well as by name. */
export const SECTION_TONE: Record<string, string> = {
  dashboard: 'text-slate-600 dark:text-slate-400',
  reports: 'text-blue-600 dark:text-blue-400',
  customers: 'text-violet-600 dark:text-violet-400',
  plans: 'text-emerald-600 dark:text-emerald-400',
  invoices: 'text-amber-600 dark:text-amber-400',
  sending: 'text-orange-600 dark:text-orange-400',
  security: 'text-red-600 dark:text-red-400',
  administrators: 'text-pink-600 dark:text-pink-400',
  settings: 'text-slate-600 dark:text-slate-400',
  plugins: 'text-fuchsia-600 dark:text-fuchsia-400',
  customizer: 'text-cyan-600 dark:text-cyan-400',
  sms: 'text-sky-600 dark:text-sky-400',
  whatsapp: 'text-green-600 dark:text-green-400',
  voice: 'text-indigo-600 dark:text-indigo-400',
  mms: 'text-cyan-600 dark:text-cyan-400',
  viber: 'text-violet-600 dark:text-violet-400',
  otp: 'text-amber-600 dark:text-amber-400',
  'chat-box': 'text-teal-600 dark:text-teal-400',
  automations: 'text-fuchsia-600 dark:text-fuchsia-400',
  contacts: 'text-pink-600 dark:text-pink-400',
  blacklist: 'text-red-600 dark:text-red-400',
  developers: 'text-slate-600 dark:text-slate-400',
  billing: 'text-emerald-600 dark:text-emerald-400',
  'sub-accounts': 'text-violet-600 dark:text-violet-400',
  announcements: 'text-amber-600 dark:text-amber-400',
}

export function navigationFor(portal: Portal): NavGroup[] {
  return portal === 'admin' ? adminNavigation : customerNavigation
}

function linkVisible(session: Session, item: NavLink | NavSection): boolean {
  return canAny(session, item.permissions) && !(item.ownersOnly && session.is_sub_account)
}

/** The menu of the user's portal, filtered to what they may open. Empty sections and groups are dropped. */
export function visibleNavigation(session: Session): NavGroup[] {
  return navigationFor(session.active_portal)
    .map((group) => ({
      ...group,
      sections: group.sections
        .filter((section) => linkVisible(session, section))
        .map((section) => ({
          ...section,
          items: section.items?.filter((item) => linkVisible(session, item)),
        }))
        .filter((section) => section.to || (section.items && section.items.length > 0)),
    }))
    .filter((group) => group.sections.length > 0)
}

/**
 * The same page in the classic (Blade) app. React paths mirror the Blade
 * ones, except the dashboard ("/") and the admin prefix, which the server
 * may have renamed (config app.admin_path).
 */
export function classicPath(session: Session, pathname: string): string {
  if (pathname === '/' || pathname === '') {
    return session.active_portal === 'admin' ? `/${session.app.admin_path}/dashboard` : '/dashboard'
  }
  if (pathname === ADMIN || pathname.startsWith(`${ADMIN}/`)) {
    return `/${session.app.admin_path}${pathname.slice(ADMIN.length)}`
  }
  return pathname
}

export interface NavMatch {
  group: NavGroup
  section: NavSection
  /** The page link, when the path belongs to one. */
  link?: NavLink
  /** True when the path is the entry itself, not a page below it (e.g. /contacts/12). */
  exact: boolean
}

/**
 * The menu entry a path belongs to: an exact match, else the longest entry the
 * path sits under (/sms/campaign-builder/7 → Campaign builder), else the
 * section that shares the first path segment.
 */
export function matchNav(groups: NavGroup[], pathname: string): NavMatch | null {
  let best: (NavMatch & { length: number }) | null = null
  let sameSegment: NavMatch | null = null
  const segment = pathname.split('/')[1] ?? ''

  for (const group of groups) {
    for (const section of group.sections) {
      const entries: { to: string; link?: NavLink }[] = section.to
        ? [{ to: section.to }]
        : (section.items ?? []).map((link) => ({ to: link.to, link }))
      for (const { to, link } of entries) {
        if (to === pathname) {
          return { group, section, link, exact: true }
        }
        if (to !== '/' && pathname.startsWith(`${to}/`) && (!best || to.length > best.length)) {
          best = { group, section, link, exact: false, length: to.length }
        }
        if (!sameSegment && segment && segment !== 'admin' && to.split('/')[1] === segment) {
          sameSegment = { group, section, exact: false }
        }
      }
    }
  }

  if (best) {
    const { length: _length, ...match } = best
    return match
  }
  return sameSegment
}

/** Finds the menu entry for a path, used to title "not rebuilt yet" pages. */
export function findNavEntry(session: Session, pathname: string): { section: NavSection; link?: NavLink } | null {
  const match = matchNav(navigationFor(session.active_portal), pathname)
  return match?.exact ? { section: match.section, link: match.link } : null
}

/** One openable page, for the "Find a page" search. */
export interface NavPage {
  title: string
  to: string
  icon: LucideIcon
  group: string
  /** Section title, for pages inside a section. */
  parent?: string
}

export function navPages(groups: NavGroup[]): NavPage[] {
  return groups.flatMap((group) =>
    group.sections.flatMap((section) =>
      section.to
        ? [{ title: section.title, to: section.to, icon: section.icon, group: group.title }]
        : (section.items ?? []).map((item) => ({
            title: item.title,
            to: item.to,
            icon: section.icon,
            group: group.title,
            parent: section.title,
          })),
    ),
  )
}

/** Pages ranked by how well their title matches: starts with, word starts with, contains, then section and group. */
export function searchPages(pages: NavPage[], query: string, limit = 12): NavPage[] {
  const q = query.trim().toLowerCase()
  if (!q) {
    return []
  }
  const rank = (page: NavPage) => {
    const title = page.title.toLowerCase()
    if (title.startsWith(q)) return 0
    if (title.split(/[\s/&]+/).some((word) => word.startsWith(q))) return 1
    if (title.includes(q)) return 2
    if (page.parent?.toLowerCase().includes(q)) return 3
    if (page.group.toLowerCase().includes(q)) return 4
    return -1
  }
  return pages
    .map((page) => [page, rank(page)] as const)
    .filter(([, score]) => score >= 0)
    .sort((a, b) => a[1] - b[1])
    .slice(0, limit)
    .map(([page]) => page)
}
