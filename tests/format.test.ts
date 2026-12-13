import assert from 'node:assert/strict'
import { test } from 'node:test'

import { formatEndDate, formatTime, isOpenEnded } from '../src/lib/format.ts'

test('a plan stored as ending centuries away has no end date', () => {
  assert.equal(isOpenEnded('3025-11-19T15:38:47Z'), true)
  assert.equal(isOpenEnded('2100-01-01T00:00:00Z'), true)
  assert.equal(formatEndDate('3025-11-19T15:38:47Z'), 'No end date')
})

test('ordinary and missing end dates are left alone', () => {
  assert.equal(isOpenEnded('2026-12-19T10:00:00Z'), false)
  assert.equal(isOpenEnded(null), false)
  assert.equal(isOpenEnded('not a date'), false)
  assert.equal(formatEndDate(null), '—')
  assert.match(formatEndDate('2026-12-19T10:00:00Z'), /2026/)
})

test('formatTime shows hours and minutes only', () => {
  assert.equal(formatTime(null), '—')
  assert.equal(formatTime('not a date'), '—')
  assert.match(formatTime('2026-12-12T21:46:00'), /^21:46$/)
})
