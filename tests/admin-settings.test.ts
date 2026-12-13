import assert from 'node:assert/strict'
import { test } from 'node:test'

import { changedStrings, filterEntries, gatewayOptions, parseTranslationFile, secretPlaceholder, type GatewayField, type TranslationEntry } from '../src/features/admin/settings/api.ts'

const entries: TranslationEntry[] = [
  { key: 'menu.Dashboard', value: 'Dashibodi', english: 'Dashboard' },
  { key: 'menu.Reports', value: '', english: 'Reports' },
  { key: 'labels.save', value: 'Save', english: 'Save' },
]

test('filterEntries searches key, translation and English', () => {
  assert.deepEqual(filterEntries(entries, {}, 'dashi', false).map((entry) => entry.key), ['menu.Dashboard'])
  assert.deepEqual(filterEntries(entries, {}, 'REPORTS', false).map((entry) => entry.key), ['menu.Reports'])
  assert.deepEqual(filterEntries(entries, {}, 'menu.', false).length, 2)
  assert.equal(filterEntries(entries, {}, '  ', false).length, 3)
})

test('filterEntries "only untranslated" keeps empty and English-only text, using unsaved edits', () => {
  assert.deepEqual(filterEntries(entries, {}, '', true).map((entry) => entry.key), ['menu.Reports', 'labels.save'])
  assert.deepEqual(filterEntries(entries, { 'menu.Reports': 'Ripoti' }, '', true).map((entry) => entry.key), ['labels.save'])
})

test('changedStrings returns only real changes to known keys', () => {
  assert.deepEqual(changedStrings(entries, { 'menu.Dashboard': 'Dashibodi', 'menu.Reports': 'Ripoti', 'nope.key': 'x' }), { 'menu.Reports': 'Ripoti' })
  assert.deepEqual(changedStrings(entries, {}), {})
})

test('parseTranslationFile keeps known string keys and counts the rest', () => {
  const known = new Set(entries.map((entry) => entry.key))
  assert.deepEqual(parseTranslationFile('{"menu.Reports":"Ripoti","menu.Other":"x","labels.save":5}', known), { strings: { 'menu.Reports': 'Ripoti' }, ignored: 2 })
  assert.throws(() => parseTranslationFile('not json', known), /not valid JSON/)
  assert.throws(() => parseTranslationFile('["a"]', known), /object/)
})

test('gatewayOptions leaves out blank secrets so the stored ones are kept', () => {
  const fields: GatewayField[] = [
    { key: 'environment', label: 'Environment', kind: 'select', required: true, value: 'sandbox', is_set: true, options: [] },
    { key: 'client_id', label: 'Client ID', kind: 'text', required: true, value: 'abc', is_set: true, options: null },
    { key: 'secret', label: 'Secret', kind: 'secret', required: true, value: null, is_set: true, options: null },
    { key: 'api_key', label: 'API key', kind: 'secret', required: true, value: null, is_set: false, options: null },
  ]
  assert.deepEqual(gatewayOptions(fields, { environment: 'production', client_id: '', secret: '  ', api_key: 'new' }), {
    environment: 'production',
    client_id: '',
    api_key: 'new',
  })
})

test('secretPlaceholder says whether a credential is saved', () => {
  assert.match(secretPlaceholder(true), /Leave blank/)
  assert.equal(secretPlaceholder(false), 'Not set')
})
