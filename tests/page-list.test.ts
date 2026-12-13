// Run: node --test tests/page-list.test.ts (from frontend/)
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { pageList } from '../src/components/page-list.ts'

test('a single page', () => {
  assert.deepEqual(pageList(1, 1), [1])
})

test('few pages show every page', () => {
  assert.deepEqual(pageList(1, 3), [1, 2, 3])
  assert.deepEqual(pageList(1, 5), [1, 2, 3, 4, 5])
})

test('first pages show 1 2 3, a gap and the last page', () => {
  assert.deepEqual(pageList(1, 52), [1, 2, 3, 'gap', 52])
})

test('a gap that would hide one page shows the page instead', () => {
  assert.deepEqual(pageList(4, 52), [1, 2, 3, 4, 5, 'gap', 52])
})

test('middle pages show neighbours with gaps on both sides', () => {
  assert.deepEqual(pageList(10, 52), [1, 'gap', 9, 10, 11, 'gap', 52])
})

test('last page shows the last three', () => {
  assert.deepEqual(pageList(52, 52), [1, 'gap', 50, 51, 52])
})
