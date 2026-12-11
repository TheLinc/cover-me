import { expect, test } from 'vitest'
import { MODELS } from '../../benchmark/judges'
import { casesHash, CHAT_PROMPTS, manifestProblems, type Manifest } from '../../benchmark/runs'

const manifest: Manifest = {
  id: '2026-12-11-dev-x', date: '2026-12-11', kind: 'dev', cases: 'dev', caseIds: [], casesHash: casesHash('dev'),
  coverMeCommit: 'abc123', qualityCommit: 'def456', judges: { claude: MODELS.claude }, tools: ['cover-me'],
  toolModels: { 'cover-me': 'claude-sonnet-5-5' }, chatPrompts: CHAT_PROMPTS,
  winBar: { rate: 0.6, ciLowerAbove: 0.5, ci: 'Wilson 95%', inventedClaims: 0, everyJudge: true, tiesWin: false }, collectionDays: 14,
}

test('a run that matches its manifest has no problems', () => {
  expect(manifestProblems(manifest, { judges: ['claude'], casesHash: casesHash('dev'), commit: 'abc123def' })).toEqual([])
})

test('changed cases, an extra judge, a new judge model or another commit each break the run', () => {
  const problems = manifestProblems({ ...manifest, judges: { claude: 'claude-old' } }, { judges: ['claude', 'gemini'], casesHash: 'other', commit: 'fff000' })
  expect(problems).toHaveLength(4)
})

test('a tool without a recorded model or plan breaks the run', () => {
  expect(manifestProblems({ ...manifest, tools: ['cover-me', 'chatgpt'], toolModels: { 'cover-me': 'x', chatgpt: '' } }, { casesHash: casesHash('dev') }))
    .toEqual(['the manifest has no model or plan for chatgpt: fill it in before committing'])
})
