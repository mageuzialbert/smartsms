/** Shapes of /api/v1/account, /notifications and /announcements (AccountController, AnnouncementController). */

export const NOTIFICATION_KEYS = ['login', 'sender_id', 'keyword', 'subscription', 'promotion', 'profile'] as const
export type NotificationKey = (typeof NOTIFICATION_KEYS)[number]

export const NOTIFICATION_LABELS: Record<NotificationKey, { label: string; description: string }> = {
  login: { label: 'Sign-ins', description: 'Each time someone signs in to your account.' },
  sender_id: { label: 'Sender IDs', description: 'When a sender ID is approved, rejected or about to expire.' },
  keyword: { label: 'Keywords', description: 'When a keyword is bought or about to expire.' },
  subscription: { label: 'Plan', description: 'Payments, renewals and the end of your plan.' },
  promotion: { label: 'Offers', description: 'News and offers from us.' },
  profile: { label: 'Profile changes', description: 'When your account details change.' },
}

export interface AccountInformation {
  company: string | null
  website: string | null
  phone: string | null
  address: string | null
  city: string | null
  postcode: string | null
  state: string | null
  country: string | null
  tax_number: string | null
  financial_address: string | null
  financial_city: string | null
  financial_postcode: string | null
  notifications: Record<NotificationKey, boolean>
}

export interface Account {
  user: {
    first_name: string
    last_name: string | null
    email: string
    locale: string | null
    timezone: string | null
    /** Path on the classic app (use classicUrl). */
    image_url: string | null
    two_factor: boolean
    webhook_url: string | null
    dlt_entity_id: string | null
    dlt_telemarketer_id: string | null
    last_access_at: string | null
  }
  information: AccountInformation
  options: {
    languages: { value: string; label: string }[]
    two_factor: boolean
    dlt: boolean
    can_delete: boolean
  }
}

export interface NotificationRow {
  uid: string
  type: string
  message: string
  read: boolean
  created_at: string | null
}

export interface AnnouncementRow {
  uid: string
  title: string
  type: string | null
  read: boolean
  created_at: string | null
}

export interface Announcement extends AnnouncementRow {
  description: string | null
}

/** Strings the information form sends, from what the server stored (nulls become ""). */
export function informationValues(information: AccountInformation) {
  const text = (value: string | null) => value ?? ''
  return {
    company: text(information.company),
    website: text(information.website),
    phone: text(information.phone),
    address: text(information.address),
    city: text(information.city),
    postcode: text(information.postcode),
    state: text(information.state),
    country: text(information.country),
    tax_number: text(information.tax_number),
    financial_address: text(information.financial_address),
    financial_city: text(information.financial_city),
    financial_postcode: text(information.financial_postcode),
    notifications: { ...information.notifications },
  }
}

export type InformationValues = ReturnType<typeof informationValues>
