import assert from 'node:assert/strict'
import { test } from 'node:test'

import { guessBirthdayField } from '../src/features/automations/api.ts'
import { chatTitle } from '../src/features/chat-box/api.ts'
import { dailySeries, datesBetween, describeChange, periodTotals } from '../src/features/dashboard/api.ts'

test('dailySeries has a bar for every day of the period and filters', () => {
  const recent = {
    from: '2026-02-26',
    to: '2026-03-02',
    daily: [
      { date: '2026-02-26', type: 'plain', direction: 'outgoing' as const, count: 3 },
      { date: '2026-02-26', type: 'voice', direction: 'incoming' as const, count: 2 },
      { date: '2026-03-02', type: 'plain', direction: 'api' as const, count: 5 },
    ],
    previous: [],
  }
  const all = dailySeries(recent, 'all', 'all')
  assert.deepEqual(
    all.map((day) => day.date),
    ['2026-02-26', '2026-02-27', '2026-02-28', '2026-03-01', '2026-03-02'],
  )
  assert.deepEqual(all[0], { date: '2026-02-26', label: '26 Feb', messages: 5 })
  assert.equal(dailySeries(recent, 'plain', 'all')[4]!.messages, 5)
  assert.equal(dailySeries(recent, 'all', 'incoming')[0]!.messages, 2)
  assert.equal(dailySeries(recent, 'voice', 'outgoing')[0]!.messages, 0)
})

test('datesBetween crosses month ends and daylight-saving changes without gaps', () => {
  assert.equal(datesBetween('2026-03-25', '2026-04-05').length, 12)
  assert.equal(datesBetween('2026-10-20', '2026-11-18').length, 30)
  assert.deepEqual(datesBetween('2026-12-31', '2027-01-01'), ['2026-12-31', '2027-01-01'])
})

test('periodTotals and describeChange compare with the 30 days before', () => {
  const recent = {
    from: '2026-11-13',
    to: '2026-12-12',
    daily: [{ date: '2026-12-01', type: 'plain', direction: 'outgoing' as const, count: 120 }],
    previous: [
      { type: 'plain', direction: 'outgoing' as const, count: 100 },
      { type: 'voice', direction: 'outgoing' as const, count: 40 },
    ],
  }
  assert.deepEqual(periodTotals(recent, 'all', 'all'), { current: 120, previous: 140 })
  assert.deepEqual(periodTotals(recent, 'plain', 'outgoing'), { current: 120, previous: 100 })
  assert.deepEqual(describeChange(120, 100), { label: 'up 20% on the 30 days before', trend: 'up' })
  assert.deepEqual(describeChange(120, 140), { label: 'down 14% on the 30 days before', trend: 'down' })
  assert.equal(describeChange(5, 5)?.trend, 'flat')
  assert.equal(describeChange(5, 0), null)
})

test('guessBirthdayField prefers a date field named like a birthday', () => {
  const fields = [
    { uid: 'a', label: 'Joined', tag: 'JOINED', type: 'date' },
    { uid: 'b', label: 'Date of birth', tag: 'DOB', type: 'date' },
    { uid: 'c', label: 'First name', tag: 'FIRST_NAME', type: 'text' },
  ]
  assert.equal(guessBirthdayField(fields), 'b')
  assert.equal(guessBirthdayField(fields.slice(0, 1)), 'a')
  assert.equal(guessBirthdayField([{ uid: 'x', label: 'Birthday', tag: 'BIRTHDAY', type: 'text' }]), 'x')
  assert.equal(guessBirthdayField(fields.slice(2)), '')
})

test('chatTitle falls back to the number', () => {
  assert.equal(chatTitle({ name: null, to: '255712345678' }), '+255712345678')
  assert.equal(chatTitle({ name: 'Asha', to: '255712345678' }), 'Asha')
})
