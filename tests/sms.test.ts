// Run: node --test tests/sms.test.ts (from frontend/)
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { countSms } from '../src/lib/sms.ts'

test('empty message', () => {
  assert.deepEqual(countSms(''), { encoding: 'gsm', length: 0, parts: 0, perPart: 160, remaining: 160 })
})

test('GSM fits 160 in one part, then 153 per part', () => {
  assert.equal(countSms('a'.repeat(160)).parts, 1)
  assert.equal(countSms('a'.repeat(161)).parts, 2)
  assert.equal(countSms('a'.repeat(306)).parts, 2)
  assert.equal(countSms('a'.repeat(307)).parts, 3)
  assert.equal(countSms('a'.repeat(161)).remaining, 145)
})

test('extension characters take two places', () => {
  const count = countSms('€'.repeat(80))
  assert.equal(count.encoding, 'gsm')
  assert.equal(count.length, 160)
  assert.equal(count.parts, 1)
})

test('Unicode fits 70, then 67 per part', () => {
  assert.equal(countSms('Habari 😀').encoding, 'unicode')
  assert.equal(countSms('ж'.repeat(70)).parts, 1)
  assert.equal(countSms('ж'.repeat(71)).parts, 2)
})
