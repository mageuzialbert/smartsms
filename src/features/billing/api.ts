import type { StatusTone } from '@/components/status-pill'

/** Shapes of /api/v1 billing, checkout, invoices and pricing (BillingController, CheckoutController, InvoiceController). */

export interface PlanSummary {
  uid: string
  name: string
  description: string | null
  is_popular: boolean
  is_current: boolean
  /** Null means unlimited. */
  sms_credit: number | null
  max_lists: number | null
  max_contacts: number | null
  max_contacts_per_list: number | null
  api_access: boolean
  sender_id_verification: boolean
  price: number
  price_label: string
  period: string
  billing_cycle: string | null
}

export type NotifyBy = 'sms' | 'email' | 'both'

export interface BillingPreferences {
  credit_warning: boolean
  credit: string
  credit_notify: NotifyBy
  subscription_warning: boolean
  end_period_last_days: string
  subscription_notify: NotifyBy
}

export interface Subscription {
  uid: string
  status: string
  active: boolean
  started_at: string | null
  ends_at: string | null
  plan: PlanSummary
  can_renew: boolean
  can_cancel: boolean
  preferences: BillingPreferences
  transactions: { uid: string; title: string; description: string | null; amount: string; status: string; created_at: string | null }[]
  logs: { message: string; created_at: string | null }[]
}

export type CheckoutKind = 'plan' | 'renew' | 'top-up' | 'senderid' | 'number' | 'keyword'

/** How a checkout page offers mobile payment (CheckoutController / BillingController@topUp). */
export interface PaymentOptions {
  /** False while iPAB Pay is switched off or not set up: show a notice, not the Pay button. */
  payable: boolean
  /** The customer's own number (255XXXXXXXXX), to pre-fill. */
  phone: string | null
  operator: Operator | null
  operators: { value: Operator; label: string }[]
}

export type Operator = 'mpesa' | 'mixx' | 'airtel' | 'halopesa'

export interface Checkout extends PaymentOptions {
  kind: CheckoutKind
  title: string
  description: string
  period: string | null
  free: boolean
  amount: number
  amount_label: string
  tax_rate: number
  tax_label: string
  total_label: string
  units: number | null
  /** Where "Cancel" goes. */
  back: string
}

export interface TopUp extends PaymentOptions {
  has_subscription: boolean
  /** Null when the plan has unlimited units. */
  balance: number | null
  currency: string
  tiers: CreditTier[]
  tax_rate: number
}

export interface CreditTier {
  from: number
  to: number
  per_unit: number
}

export type PaymentStatus = 'pending' | 'successful' | 'failed'

/** A mobile-money payment (PaymentController@payload). */
export interface Payment {
  uid: string
  kind: CheckoutKind
  title: string
  status: PaymentStatus
  /** Paid and applied; false while an admin still has to finish a paid order. */
  delivered: boolean
  total: number
  units: number | null
  phone: string
  operator: Operator
  operator_label: string
  receipt: string | null
  failure_reason: string | null
  invoice_uid: string | null
  created_at: string | null
}

export interface InvoiceRow {
  uid: string
  number: number
  type: string
  description: string | null
  status: string
  total_label: string
  created_at: string | null
}

export interface InvoiceDetail extends InvoiceRow {
  transaction_id: string | null
  paid_by: string | null
  /** Where to send the money, for an offline invoice not paid yet. */
  pay_to: string | null
  subtotal_label: string
  tax_label: string
  tax_rate: number
  issuer: { name: string; address: string; logo: string | null }
  recipient: {
    name: string
    email: string | null
    address: string | null
    city: string | null
    state: string | null
    postcode: string | null
    country: string | null
  }
}

export interface PricingRow {
  uid: string
  country: string
  iso_code: string
  country_code: string
  prices: { channel: string; send: number; receive: number }[]
}

export const INVOICE_STATUS: Record<string, { label: string; tone: StatusTone }> = {
  paid: { label: 'Paid', tone: 'success' },
  unpaid: { label: 'Unpaid', tone: 'warning' },
  pending: { label: 'Pending', tone: 'info' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
}

export const INVOICE_TYPE: Record<string, string> = {
  subscription: 'Subscription',
  senderid: 'Sender ID',
  keyword: 'Keyword',
  number: 'Number',
  top_up: 'Top up',
}

export const SUBSCRIPTION_STATUS: Record<string, { label: string; tone: StatusTone }> = {
  active: { label: 'Active', tone: 'success' },
  new: { label: 'Awaiting payment', tone: 'warning' },
  pending: { label: 'Pending', tone: 'info' },
  ended: { label: 'Ended', tone: 'neutral' },
  renew: { label: 'Renewing', tone: 'info' },
}

export const NOTIFY_OPTIONS: { value: NotifyBy; label: string }[] = [
  { value: 'email', label: 'Email' },
  { value: 'sms', label: 'SMS' },
  { value: 'both', label: 'Email and SMS' },
]

/** The price tier an amount falls in (inclusive at both ends), as the server picks it. */
export function tierFor(tiers: readonly CreditTier[], amount: number): CreditTier | null {
  if (!(amount > 0)) return null
  return tiers.find((tier) => tier.from <= amount && amount <= tier.to && tier.per_unit > 0) ?? null
}

/** SMS units an amount buys, or null when it is outside every tier (CheckoutController::units). */
export function unitsFor(tiers: readonly CreditTier[], amount: number): number | null {
  const tier = tierFor(tiers, amount)
  return tier ? Math.round(amount / tier.per_unit) : null
}

/** "Unlimited" for null limits. */
export function limitLabel(value: number | null, noun: string): string {
  return value === null ? `Unlimited ${noun}` : `${new Intl.NumberFormat('en').format(value)} ${noun}`
}

/** What a plan gives, as short lines. */
export function planFeatures(plan: PlanSummary): string[] {
  return [
    limitLabel(plan.sms_credit, 'SMS units'),
    limitLabel(plan.max_lists, 'contact groups'),
    limitLabel(plan.max_contacts, 'contacts'),
    plan.api_access ? 'API access' : 'No API access',
    plan.sender_id_verification ? 'Sender IDs need approval' : 'Any sender ID',
  ]
}

/** 255XXXXXXXXX for a Tanzanian mobile number, else null (PaymentService::normalizePhone). */
export function normalizePhone(input: string): string | null {
  let digits = input.replace(/\D/g, '')
  if (digits.startsWith('0')) digits = `255${digits.slice(1)}`
  else if (digits.length === 9) digits = `255${digits}`
  return /^255[67]\d{8}$/.test(digits) ? digits : null
}

/** The network a Tanzanian number belongs to, from its prefix (PaymentService::operatorFor). */
export function operatorFor(input: string): Operator | null {
  const phone = normalizePhone(input)
  if (!phone) return null
  const prefix = phone.slice(3, 5)
  if (['74', '75', '76'].includes(prefix)) return 'mpesa'
  if (['65', '67', '71', '77'].includes(prefix)) return 'mixx'
  if (['68', '69', '78'].includes(prefix)) return 'airtel'
  if (['61', '62'].includes(prefix)) return 'halopesa'
  return null
}

/** "0754 000 111" for 255754000111. */
export function localPhone(phone: string | null): string {
  if (!phone) return ''
  const local = phone.startsWith('255') ? `0${phone.slice(3)}` : phone
  return local.replace(/^(\d{4})(\d{3})(\d{3})$/, '$1 $2 $3')
}

/** Where a checkout of this kind is opened in the app. */
export function checkoutPath(kind: CheckoutKind, uid?: string): string {
  switch (kind) {
    case 'plan':
      return `/subscriptions/${uid}/purchase`
    case 'renew':
      return `/subscriptions/${uid}/renew`
    case 'top-up':
      return '/top-up'
    case 'senderid':
      return `/senderid/${uid}/pay`
    case 'number':
      return `/numbers/${uid}/pay`
    case 'keyword':
      return `/keywords/${uid}/pay`
  }
}
