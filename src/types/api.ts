/** Shapes returned by the Laravel API in routes/spa.php (prefix /api/v1). */

/** Which side of the platform the signed-in user works in. */
export type Portal = 'admin' | 'customer'

export interface Session {
  user: {
    id: number
    uid: string
    first_name: string
    last_name: string | null
    email: string
    /** Profile picture path on the classic app (use classicUrl); null when the user has none. */
    image_url: string | null
    locale: string | null
    timezone: string | null
    /** SMS balance; "-1" means unlimited. Null for admins. */
    sms_unit: string | null
  }
  is_admin: boolean
  is_customer: boolean
  /** User id 1: passes every permission check, as in the Blade app. */
  is_super_admin: boolean
  /** A customer's team member: no billing of their own and no sub-accounts. */
  is_sub_account: boolean
  /** The admin's name while an admin is signed in as this customer ("Log in as"); null otherwise. */
  impersonated_by: string | null
  /** A sub-account working on its main account: the sub-account's name, for the way back. */
  sub_account_session: string | null
  /** A sub-account on its own account: the main account it can open. */
  parent_account: { name: string } | null
  /** False until the email address is confirmed; the app then asks for that first. */
  email_verified: boolean
  /** Both an admin and a customer: the user menu offers a switch between the portals. */
  can_switch_portal: boolean
  active_portal: Portal
  /**
   * Abilities for the active portal. Admin abilities use spaces
   * ("view customer"), customer abilities use underscores ("view_reports").
   */
  permissions: string[]
  app: {
    name: string
    logo_url: string | null
    /** Root URL of the classic (Blade) app, for pages not rebuilt yet. */
    classic_base_url: string
    /** URL prefix of the classic admin pages, usually "admin". */
    admin_path: string
    /** Platform look from the theme customizer. A person's own light/dark and sidebar choices win. */
    theme?: {
      appearance: 'light' | 'dark'
      sidebar_collapsed: boolean
      layout_width: 'full' | 'boxed'
      breadcrumbs: boolean
    }
  }
}

/**
 * Date range filter on API requests (Y-m-d). Every endpoint uses these
 * names.
 */
export interface DateRangeParams {
  start_date: string
  end_date: string
}

export interface PageMeta {
  current_page: number
  last_page: number
  per_page: number
  total: number
}

export interface Paginated<T> {
  data: T[]
  meta: PageMeta
}

export interface Option {
  id: number
  name: string
}
