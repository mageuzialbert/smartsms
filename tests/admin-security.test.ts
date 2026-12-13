import assert from 'node:assert/strict'
import { test } from 'node:test'

import { filterPermissionGroups, spamWords } from '../src/features/admin/security/api.ts'
import { blacklistNumbers } from '../src/features/contacts/helpers.ts'

test('spamWords keeps one of each word, ignoring case and blank lines', () => {
  assert.deepEqual(spamWords('Free money\r\n\n  free MONEY \nwinner\n'), ['Free money', 'winner'])
  assert.deepEqual(spamWords('   \n'), [])
})

test('blacklistNumbers cleans like the server and drops non-numbers', () => {
  assert.deepEqual(blacklistNumbers('+255 712-345 678\n(255)754000111\nabc\n255712345678\n123456789012345', 'new_line'), ['255712345678', '255754000111'])
  assert.deepEqual(blacklistNumbers('255700000001,255700000002', ','), ['255700000001', '255700000002'])
  assert.deepEqual(blacklistNumbers('255700000001\t255700000002', 'tab'), ['255700000001', '255700000002'])
})

test('filterPermissionGroups matches a category or a permission', () => {
  const groups = [
    { category: 'Customer', permissions: [{ value: 'view customer', label: 'View' }, { value: 'delete customer', label: 'Delete' }] },
    { category: 'Plan', permissions: [{ value: 'manage plans', label: 'Manage plans' }, { value: 'delete plans', label: 'Delete' }] },
  ]
  assert.equal(filterPermissionGroups(groups, ' ').length, 2)
  assert.deepEqual(filterPermissionGroups(groups, 'customer')[0]!.permissions.length, 2)
  assert.deepEqual(
    filterPermissionGroups(groups, 'manage').map((group) => [group.category, group.permissions.map((item) => item.value)]),
    [['Plan', ['manage plans']]],
  )
  assert.deepEqual(filterPermissionGroups(groups, 'nothing'), [])
})
