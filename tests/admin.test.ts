import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  formatPrice,
  growthSeries,
  initials,
  missingFields,
  pricedChannels,
  readShare,
  revenueSeries,
  suggestMapping,
  unitsLabel,
} from '../src/features/admin/api.ts'

test('formatPrice fills the currency format', () => {
  assert.equal(formatPrice('TZS{PRICE}', 1200), 'TZS1,200')
  assert.equal(formatPrice('{PRICE} USD', 12.5), '12.5 USD')
  assert.equal(formatPrice('$', 3), '$3')
})

test('revenueSeries has a point for every day of the period', () => {
  const series = revenueSeries(
    {
      from: '2026-02-26',
      total: 15,
      previous: 0,
      daily: [
        { date: '2026-02-27', amount: 10 },
        { date: '2026-03-01', amount: 5 },
        { date: '2026-01-31', amount: 99 },
      ],
    },
    '2026-03-01',
  )
  assert.equal(series.length, 4)
  assert.deepEqual(series[1], { date: '2026-02-27', amount: 10 })
  assert.equal(series.reduce((sum, row) => sum + row.amount, 0), 15)
})

test('growthSeries names each month, with the year for the tooltip', () => {
  const series = growthSeries([
    { month: '2025-12', customers: 1 },
    { month: '2026-01', customers: 4 },
  ])
  assert.deepEqual(series, [
    { month: 'Dec', label: 'December 2025', customers: 1 },
    { month: 'Jan', label: 'January 2026', customers: 4 },
  ])
})

test('suggestMapping matches headers to fields once each', () => {
  const fields = [
    { value: 'first_name', label: 'First Name' },
    { value: 'email', label: 'Email' },
    { value: 'phone', label: 'Phone' },
  ]
  assert.deepEqual(suggestMapping(['First name', 'EMAIL', 'Notes', 'phone', 'Phone'], fields), {
    'First name': 'first_name',
    EMAIL: 'email',
    Notes: null,
    phone: 'phone',
    Phone: null,
  })
})

test('missingFields lists required fields no column is matched to', () => {
  assert.deepEqual(missingFields({ a: 'email', b: null, c: 'phone' }, ['first_name', 'email', 'password', 'phone']), ['first_name', 'password'])
  assert.deepEqual(missingFields({ a: 'email' }, ['email']), [])
})

test('unitsLabel and initials', () => {
  const format = (value: number) => value.toLocaleString('en-US')
  assert.equal(unitsLabel('-1', format), 'Unlimited')
  assert.equal(unitsLabel('5000', format), '5,000')
  assert.equal(unitsLabel(null, format), '—')
  assert.equal(initials('Amina  Said Juma'), 'AS')
  assert.equal(initials('neema'), 'N')
})

test('pricedChannels keeps channels with a send or receive price', () => {
  const prices = { plain_sms: '1', receive_plain_sms: '0', voice_sms: '0', receive_voice_sms: '2', mms_sms: '0', receive_mms_sms: '0' }
  assert.deepEqual(
    pricedChannels(prices).map((channel) => channel.label),
    ['SMS', 'Voice'],
  )
})

test('readShare is a whole percentage, or null without recipients', () => {
  assert.equal(readShare({ recipients: 3, read: 1 }), 33)
  assert.equal(readShare({ recipients: 0, read: 0 }), null)
})

import { tierProblems, unitsForAmount } from '../src/features/admin/api.ts'

const tiers = [
  { unit_from: '1000', unit_to: '50000', per_credit_cost: '20' },
  { unit_from: '50001', unit_to: '1000000', per_credit_cost: '15' },
]

test('unitsForAmount uses the tier the amount falls in, like the server', () => {
  assert.deepEqual(unitsForAmount(tiers, 1000), { units: 50, perUnit: 20 })
  assert.deepEqual(unitsForAmount(tiers, 60000), { units: 4000, perUnit: 15 })
  assert.equal(unitsForAmount(tiers, 999), null)
  assert.equal(unitsForAmount(tiers, 0), null)
})

test('tierProblems finds reversed and overlapping rows', () => {
  assert.deepEqual(tierProblems(tiers), [])
  assert.deepEqual(tierProblems([{ unit_from: '10', unit_to: '5' }]), ['Row 1: “to” is below “from”.'])
  assert.deepEqual(
    tierProblems([
      { unit_from: '500', unit_to: '900' },
      { unit_from: '1', unit_to: '600' },
    ]),
    ['Rows 2 and 1 overlap.'],
  )
  assert.deepEqual(tierProblems([{ unit_from: '1.5', unit_to: '3' }]), ['Row 1: enter whole amounts.'])
})
