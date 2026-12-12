import { test } from 'node:test'
import assert from 'node:assert/strict'
import { missingRef } from './check-quality-refs.mjs'

const tailor = 'extension/src/lib/ai/resume-tailor.ts'

test('a writing change with no rule reference fails', () => {
  assert.deepEqual(missingRef([tailor, 'README.md'], 'Tighten the summary'), [tailor])
})

test('a rule id, a docs/quality change or "Rule: none" passes it', () => {
  assert.deepEqual(missingRef([tailor], 'Place keywords once (R9, R17)'), [])
  assert.deepEqual(missingRef([tailor, 'docs/quality/log.md'], 'Tighten the summary'), [])
  assert.deepEqual(missingRef([tailor], 'Rename a variable\n\nRule: none (no prompt text changed)'), [])
})

test('tests and unrelated files need nothing', () => {
  assert.deepEqual(missingRef(['extension/eval/checks.test.ts', 'web/app/page.tsx'], 'Fix a test'), [])
})

test('words that look like ids but are not still fail', () => {
  assert.deepEqual(missingRef(['extension/eval/checks.ts'], 'Run an A/B test on Tier 1 keywords'), ['extension/eval/checks.ts'])
})
