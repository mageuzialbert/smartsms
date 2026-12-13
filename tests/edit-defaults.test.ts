import assert from 'node:assert/strict'
import { test } from 'node:test'

import { localParts } from '../src/features/compose/edit-defaults.ts'

test('localParts shows the time in the campaign time zone', () => {
  assert.deepEqual(localParts('2026-12-20T07:30:00Z', 'Africa/Nairobi'), { date: '2026-12-20', time: '10:30' })
  assert.deepEqual(localParts('2026-12-31T23:15:00Z', 'Asia/Tokyo'), { date: '2027-01-01', time: '08:15' })
})

test('localParts handles missing and bad values', () => {
  assert.equal(localParts(null, 'UTC'), null)
  assert.equal(localParts('not a date', 'UTC'), null)
  assert.ok(localParts('2026-12-20T07:30:00Z', 'Not/AZone'))
})
