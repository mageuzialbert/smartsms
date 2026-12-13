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

export interface Checkout {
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
  /** Classic (Blade) path the payment form posts to. */
  action: string
  /** Extra hidden fields for that form (top-up: sms_unit, balance). */
  fields: Record<string, string>
  /** Where "Cancel" goes. */
  back: string
  payment_methods: { value: string; label: string }[]
  billing: BillingDetails
  countries: string[]
  csrf_token: string
}

export interface BillingDetails {
  first_name: string
  last_name: string | null
  email: string
  phone: string | null
  address: string | null
  city: string | null
  postcode: string | null
  country: string | null
}

export interface TopUp {
  has_subscription: boolean
  /** Null when the plan has unlimited units. */
  balance: number | null
  currency: string
  tiers: CreditTier[]
}

export interface CreditTier {
  from: number
  to: number
  per_unit: number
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

/**
 * The fields the classic payment form expects (Blade PayPaymentRequest and
 * the top-up checkout), in posting order: the session token, the billing
 * details, the chosen gateway and any hidden fields of the item.
 */
export function paymentFields(checkout: Pick<Checkout, 'csrf_token' | 'fields'>, values: BillingDetails & { payment_methods: string }): [string, string][] {
  const fields: [string, string][] = [['_token', checkout.csrf_token]]
  const order: (keyof BillingDetails | 'payment_methods')[] = ['first_name', 'last_name', 'email', 'phone', 'address', 'city', 'postcode', 'country', 'payment_methods']
  for (const key of order) fields.push([key, (values[key] ?? '').toString().trim()])
  for (const [key, value] of Object.entries(checkout.fields)) fields.push([key, value])
  return fields
}

/** Sends the browser to the classic payment endpoint with a normal form POST, so every gateway keeps working. */
export function submitClassicForm(url: string, fields: [string, string][]): void {
  const form = document.createElement('form')
  form.method = 'post'
  form.action = url
  form.style.display = 'none'
  for (const [name, value] of fields) {
    const input = document.createElement('input')
    input.type = 'hidden'
    input.name = name
    input.value = value
    form.appendChild(input)
  }
  document.body.appendChild(form)
  form.submit()
}

/** Where a checkout of this kind is opened in the app. */
export function checkoutPath(kind: CheckoutKind, uid?: string, amount?: number): string {
  switch (kind) {
    case 'plan':
      return `/subscriptions/${uid}/purchase`
    case 'renew':
      return `/subscriptions/${uid}/renew`
    case 'top-up':
      return `/top-up/checkout?amount=${amount ?? ''}`
    case 'senderid':
      return `/senderid/${uid}/pay`
    case 'number':
      return `/numbers/${uid}/pay`
    case 'keyword':
      return `/keywords/${uid}/pay`
  }
}
