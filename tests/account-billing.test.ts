import assert from 'node:assert/strict'
import { test } from 'node:test'

import { permissionDefaults, togglePermissions } from '../src/features/account/permissions.ts'
import { informationValues } from '../src/features/account/api.ts'
import { checkoutPath, limitLabel, localPhone, normalizePhone, operatorFor, planFeatures, tierFor, unitsFor } from '../src/features/billing/api.ts'

const tiers = [
  { from: 1000, to: 50000, per_unit: 20 },
  { from: 50001, to: 1000000, per_unit: 15 },
]

test('unitsFor picks the tier like the server and rounds', () => {
  assert.equal(unitsFor(tiers, 1000), 50)
  assert.equal(unitsFor(tiers, 50000), 2500)
  assert.equal(unitsFor(tiers, 60000), 4000)
  assert.equal(unitsFor(tiers, 999), null)
  assert.equal(unitsFor(tiers, 0), null)
  assert.equal(unitsFor(tiers, Number.NaN), null)
  assert.equal(tierFor([{ from: 1, to: 10, per_unit: 0 }], 5), null)
})

test('phone numbers are normalised and their network guessed like the server', () => {
  assert.equal(normalizePhone('+255 754 000 111'), '255754000111')
  assert.equal(normalizePhone('0754000111'), '255754000111')
  assert.equal(normalizePhone('754000111'), '255754000111')
  assert.equal(normalizePhone('255254000111'), null)
  assert.equal(normalizePhone('0754'), null)
  assert.equal(operatorFor('0754000111'), 'mpesa')
  assert.equal(operatorFor('0715000111'), 'mixx')
  assert.equal(operatorFor('0687000111'), 'airtel')
  assert.equal(operatorFor('0622000111'), 'halopesa')
  assert.equal(operatorFor('0800000111'), null)
  assert.equal(localPhone('255754000111'), '0754 000 111')
  assert.equal(localPhone(null), '')
})

test('checkoutPath mirrors the classic addresses', () => {
  assert.equal(checkoutPath('plan', 'p1'), '/subscriptions/p1/purchase')
  assert.equal(checkoutPath('renew', 's1'), '/subscriptions/s1/renew')
  assert.equal(checkoutPath('top-up'), '/top-up')
  assert.equal(checkoutPath('senderid', 'x'), '/senderid/x/pay')
})

test('plan limits read "Unlimited" for null', () => {
  assert.equal(limitLabel(null, 'contacts'), 'Unlimited contacts')
  assert.equal(limitLabel(5000, 'SMS units'), '5,000 SMS units')
  const features = planFeatures({
    uid: 'p', name: 'P', description: null, is_popular: false, is_current: false, sms_credit: 100, max_lists: null, max_contacts: 10,
    max_contacts_per_list: null, api_access: true, sender_id_verification: false, price: 1, price_label: '1', period: 'month', billing_cycle: 'monthly',
  })
  assert.deepEqual(features, ['100 SMS units', 'Unlimited contact groups', '10 contacts', 'API access', 'Any sender ID'])
})

test('sub-account permissions: defaults skip the dashboard, toggling keeps order', () => {
  const groups = [
    { category: 'Dashboard', permissions: [{ value: 'access_backend', label: 'Dashboard', default: true }] },
    { category: 'Contacts', permissions: [{ value: 'view_contact', label: 'Read', default: true }, { value: 'delete_contact', label: 'Delete', default: false }] },
  ]
  assert.deepEqual(permissionDefaults(groups), ['view_contact'])
  assert.deepEqual(togglePermissions(['a'], ['b', 'a'], true), ['a', 'b'])
  assert.deepEqual(togglePermissions(['a', 'b', 'c'], ['a', 'c'], false), ['b'])
})

test('informationValues turns nulls into empty strings', () => {
  const values = informationValues({
    company: null, website: null, phone: '255', address: 'a', city: 'c', postcode: null, state: null, country: 'T',
    tax_number: null, financial_address: null, financial_city: null, financial_postcode: null,
    notifications: { login: false, sender_id: true, keyword: true, subscription: true, promotion: false, profile: true },
  })
  assert.equal(values.company, '')
  assert.equal(values.phone, '255')
  assert.equal(values.notifications.sender_id, true)
})

test('developers: token mask and sending-server form values', async () => {
  const { channelValues, maskToken } = await import('../src/features/developers/api.ts')
  assert.equal(maskToken(null), '')
  assert.equal(maskToken('short'), '•••••')
  const masked = maskToken('14|abcdefghijklmnopqrstuvwxyz')
  assert.ok(masked.startsWith('14|abcd') && masked.endsWith('vwxyz') && !masked.includes('klm'))
  assert.deepEqual(
    channelValues([
      { key: 'sending_server', label: 'SMS', selected: 3, options: [] },
      { key: 'otp_sending_server', label: 'OTP', selected: null, options: [] },
    ]),
    { sending_server: '3', otp_sending_server: '' },
  )
})
