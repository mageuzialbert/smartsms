// Run: node --test tests/contacts-helpers.test.ts (from frontend/)
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { contactName, countNumbers, editContactPath, tagFromLabel } from '../src/features/contacts/helpers.ts'
import { formatDate, plural } from '../src/lib/format.ts'

test('countNumbers splits like the server and ignores blanks', () => {
  assert.equal(countNumbers('', 'new_line'), 0)
  assert.equal(countNumbers('255712345678\n\n 255754000111 \r\n', 'new_line'), 2)
  assert.equal(countNumbers('1,2,,3', ','), 3)
  assert.equal(countNumbers('1|2', '|'), 2)
  assert.equal(countNumbers('1\t2\t3', 'tab'), 3)
  assert.equal(countNumbers('1;2', ','), 1)
})

test('tagFromLabel makes an upper-case tag', () => {
  assert.equal(tagFromLabel('City'), 'CITY')
  assert.equal(tagFromLabel(' Date of birth '), 'DATE_OF_BIRTH')
  assert.equal(tagFromLabel('E-mail (work)'), 'E_MAIL_WORK')
  assert.equal(tagFromLabel('   '), '')
})

test('contactName prefers the name, else the phone', () => {
  assert.equal(contactName({ phone: '255712345678', values: { FIRST_NAME: 'Asha', LAST_NAME: 'Mrema' } }), 'Asha Mrema')
  assert.equal(contactName({ phone: '255712345678', values: { FIRST_NAME: 'Asha' } }), 'Asha')
  assert.equal(contactName({ phone: '255712345678', values: { FIRST_NAME: '', LAST_NAME: '' } }), '255712345678')
})

test('editContactPath mirrors the classic edit address', () => {
  assert.equal(editContactPath('g1', 'c 2'), '/contacts/g1/edit?contact_id=c%202')
})

test('format helpers', () => {
  assert.equal(plural(1, 'contact'), '1 contact')
  assert.equal(plural(1200, 'contact'), '1,200 contacts')
  assert.equal(formatDate(null), '—')
  assert.equal(formatDate('not a date'), '—')
  assert.equal(formatDate('2026-12-12T10:00:00Z'), '12 Dec 2026')
})
