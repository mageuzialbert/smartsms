import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  BILLING_KEYS,
  billingInput,
  filterGateways,
  priceInput,
  quotaLabel,
  tagFor,
  visibleFields,
  type GatewayField,
  type GatewayOption,
} from '../src/features/admin/sending/api.ts'

const gateways: GatewayOption[] = [
  { key: 'Twilio', name: 'Twilio', type: 'http', features: ['plain', 'mms', 'whatsapp'] },
  { key: 'SMPP', name: 'SMPP', type: 'smpp', features: ['plain'] },
  { key: 'WhatSender', name: 'WhatSender', type: 'whatsapp', features: ['whatsapp'] },
  { key: 'TwilioCopilot', name: 'Copilot by Twilio', type: 'http', features: ['plain'] },
]

test('filterGateways matches name or key and puts name prefixes first', () => {
  assert.deepEqual(filterGateways(gateways, 'twilio', 'all').map((g) => g.key), ['Twilio', 'TwilioCopilot'])
  assert.deepEqual(filterGateways(gateways, '  ', 'all').length, 4)
  assert.deepEqual(filterGateways(gateways, 'nothing', 'all'), [])
})

test('filterGateways narrows by kind', () => {
  assert.deepEqual(filterGateways(gateways, '', 'smpp').map((g) => g.key), ['SMPP'])
  assert.deepEqual(filterGateways(gateways, '', 'whatsapp').map((g) => g.key), ['Twilio', 'WhatSender'])
  assert.deepEqual(filterGateways(gateways, '', 'sms').map((g) => g.key), ['Twilio', 'SMPP', 'TwilioCopilot'])
})

test('visibleFields hides fields for the other mode', () => {
  const field = (name: string, show_when?: GatewayField['show_when']): GatewayField => ({
    name,
    label: name,
    input: 'text',
    required: false,
    secret: false,
    value: '',
    show_when,
  })
  const fields = [field('mode'), field('device', { field: 'mode', value: 'devices' }), field('gateway', { field: 'mode', value: 'credits' })]
  assert.deepEqual(visibleFields(fields, { mode: 'devices' }).map((f) => f.name), ['mode', 'device'])
  assert.deepEqual(visibleFields(fields, {}).map((f) => f.name), ['mode'])
})

test('quotaLabel reads naturally', () => {
  assert.equal(quotaLabel({ value: 500, base: 1, unit: 'minute' }), '500 per minute')
  assert.equal(quotaLabel({ value: 6000, base: 2, unit: 'hour' }), '6,000 per 2 hours')
})

test('billingInput sends every channel, blanks and junk as 0', () => {
  const out = billingInput({ plain_sms: '1,200', receive_plain_sms: '', mms_sms: '-3', voice_sms: 'abc' } as Record<string, string>)
  assert.deepEqual(Object.keys(out).sort(), [...BILLING_KEYS].sort())
  assert.equal(out.plain_sms, 1200)
  assert.equal(out.receive_plain_sms, 0)
  assert.equal(out.mms_sms, 0)
  assert.equal(out.voice_sms, 0)
})

test('priceInput only sends a frequency for custom cycles', () => {
  const base = { price: '1,500 ', currency_id: '13', billing_cycle: 'monthly', frequency_amount: '3', frequency_unit: 'week' }
  assert.deepEqual(priceInput(base), { price: '1500', currency_id: '13', billing_cycle: 'monthly', frequency_amount: null, frequency_unit: null })
  assert.deepEqual(priceInput({ ...base, billing_cycle: 'custom' }).frequency_amount, '3')
})

test('tagFor matches the API placeholder', () => {
  assert.equal(tagFor(' Policy number '), 'policy_number')
  assert.equal(tagFor('Due-Date'), 'due_date')
})
