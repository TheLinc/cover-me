import { expect, test } from 'vitest'
import { MODELS } from '../../benchmark/judges'
import { casesHash, manifestProblems, type Manifest } from '../../benchmark/runs'

const manifest: Manifest = {
  id: '2026-12-11-dev-x', date: '2026-12-11', kind: 'dev', cases: 'dev', caseIds: [], casesHash: casesHash('dev'),
  coverMeCommit: 'abc123', qualityCommit: 'def456', judges: { claude: MODELS.claude }, tools: ['cover-me'],
  winBar: { rate: 0.6, ciLowerAbove: 0.5, ci: 'Wilson 95%', inventedClaims: 0 }, collectionDays: 14,
}

test('a run that matches its manifest has no problems', () => {
  expect(manifestProblems(manifest, { judges: ['claude'], casesHash: casesHash('dev'), commit: 'abc123def' })).toEqual([])
})

test('changed cases, an extra judge, a new judge model or another commit each break the run', () => {
  const problems = manifestProblems({ ...manifest, judges: { claude: 'claude-old' } }, { judges: ['claude', 'gemini'], casesHash: 'other', commit: 'fff000' })
  expect(problems).toHaveLength(4)
})
