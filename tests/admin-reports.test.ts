import assert from 'node:assert/strict'
import { test } from 'node:test'

import { adminReportScope, percent } from '../src/features/admin/reports/api.ts'
import { CUSTOMER_REPORTS, dailyParts } from '../src/features/reports/api.ts'

test('percent rounds and survives an empty whole', () => {
  assert.equal(percent(1, 3), 33)
  assert.equal(percent(2, 3), 67)
  assert.equal(percent(5, 0), 0)
})

test('dailyParts adds every message type of a day', () => {
  assert.deepEqual(
    dailyParts([
      { date: '2026-12-01', plain: 10, whatsapp: 2 },
      { date: '2026-12-02', otp: 3 },
    ]),
    [
      { date: '2026-12-01', parts: 12 },
      { date: '2026-12-02', parts: 3 },
    ],
  )
})

test('report scopes point at the right API and campaign pages', () => {
  const admin = adminReportScope({ customers: [{ value: 'c1', label: 'Juma' }], servers: [] })
  assert.equal(admin.api, '/admin/reports')
  assert.equal(admin.campaignLink('x'), '/admin/reports/campaigns/x/overview')
  assert.equal(admin.admin?.customers.length, 1)
  assert.deepEqual(adminReportScope(undefined).admin, { customers: [], servers: [] })
  assert.equal(CUSTOMER_REPORTS.campaignLink('x'), '/reports/campaigns/x/overview')
  assert.equal(CUSTOMER_REPORTS.admin, undefined)
})
