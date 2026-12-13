import assert from 'node:assert/strict'
import { test } from 'node:test'

import { guessPhoneColumn, splitTags } from '../src/features/compose/api.ts'

test('a column named like phone numbers wins', () => {
  assert.equal(guessPhoneColumn([['name', 'Mobile'], ['Asha', '0712']], true), 1)
})

test('without names, the first column of long digit runs', () => {
  assert.equal(guessPhoneColumn([['Asha', '+255 712 345 678'], ['Baraka', '255754000111']], false), 1)
})

test('nothing phone-like falls back to the first column', () => {
  assert.equal(guessPhoneColumn([['a', 'b'], ['c', 'd']], true), 0)
})

test('splitTags separates {TAGS} from the text around them', () => {
  assert.deepEqual(splitTags('Hi {FIRST_NAME}, see {phone}!'), [{ text: 'Hi ' }, { tag: 'FIRST_NAME' }, { text: ', see ' }, { tag: 'phone' }, { text: '!' }])
  assert.deepEqual(splitTags('{A}{B}'), [{ tag: 'A' }, { tag: 'B' }])
  assert.deepEqual(splitTags('no tags, {not a tag}'), [{ text: 'no tags, {not a tag}' }])
  assert.deepEqual(splitTags(''), [])
})
