import { describe, expect, test } from 'vitest'
import { derivePlanningProgress, deriveTailorProgress } from './ai/tailor-progress'
import { letterSteps, tailorSteps } from './progress-steps'

const states = (steps: { state: string }[]) => steps.map((s) => s.state)
const active = (progress: string) => tailorSteps(progress, true, true).find((s) => s.state === 'active')

describe('letterSteps', () => {
  test('reading the posting, then writing, then the check (#519)', () => {
    expect(letterSteps('', false).map((s) => s.label)).toEqual(['Read the posting', 'Write the letter', 'Check it against your resume'])
    expect(states(letterSteps('', false))).toEqual(['active', 'todo', 'todo'])
    expect(states(letterSteps('', true))).toEqual(['done', 'active', 'todo'])
    expect(states(letterSteps('Checking', true))).toEqual(['done', 'done', 'active'])
  })

  test('the write step shows its thinking, and the fix is the check step\'s detail (#519)', () => {
    expect(letterSteps('Planning: Matching the night-shift ICU duties to her med-surg work.', true)[1]).toEqual({
      label: 'Write the letter', state: 'active', detail: 'Matching the night-shift ICU duties to her med-surg work.', thought: true,
    })
    expect(letterSteps('Fixing', true)[2]).toEqual({ label: 'Check it against your resume', state: 'active', detail: 'Making corrections' })
  })
})

describe('tailorSteps', () => {
  test('four steps, in order', () => {
    expect(tailorSteps('', false, true).map((s) => s.label)).toEqual(['Read the posting', 'Plan the changes', 'Rewrite your resume', 'Check and score'])
    expect(states(tailorSteps('', false, true))).toEqual(['active', 'todo', 'todo', 'todo'])
  })

  test('the posting is done once it is read; thinking is "Plan"', () => {
    expect(states(tailorSteps('', true, true))).toEqual(['done', 'active', 'todo', 'todo'])
    expect(states(tailorSteps('Analyzing the job posting…', true, true))).toEqual(['done', 'active', 'todo', 'todo'])
    expect(active('Something new…')?.label).toBe('Plan the changes')
  })

  test('every part being written is "Rewrite", with the part as the detail', () => {
    expect(active('Writing your summary…')).toEqual({ label: 'Rewrite your resume', state: 'active', detail: 'Summary' })
    expect(active('Rewriting experience (2 of 3)…')?.detail).toBe('Experience, 2 of 3')
    expect(active('Rewriting experience…')?.detail).toBe('Experience')
    expect(active('Tailoring projects…')?.detail).toBe('Projects')
    expect(active('Optimizing skills…')?.detail).toBe('Skills')
  })

  test('the keyword lists, and the checks after them, are "Check and score"', () => {
    expect(states(tailorSteps('Scoring ATS match…', true, true))).toEqual(['done', 'done', 'done', 'active'])
  })

  test('no label the writing sends takes the steps back (#653)', () => {
    const sent = ['', '{"summary": "', '{"summary": "", "experience": [{"job": 0', '"experience": [], "projects": [', '"projects": [], "skills": [', '"keywordMatch"']
    const at = sent.map((raw) => states(tailorSteps(deriveTailorProgress(raw, 2), true, true)).indexOf('active'))
    expect(at).toEqual([1, 2, 2, 2, 2, 3])
  })

  test('planning says what it is doing before the first title arrives (#653)', () => {
    expect(active('')).toEqual({ label: 'Plan the changes', state: 'active', detail: 'Comparing your resume with the posting' })
  })

  test('no "Summary" detail when the summary is off', () => {
    expect(tailorSteps('Writing your summary…', true, false).find((s) => s.state === 'active')).toEqual({ label: 'Rewrite your resume', state: 'active' })
  })

  test('the first-run resume read is part of planning', () => {
    expect(active('Reading your resume (first run only)…')).toEqual({ label: 'Plan the changes', state: 'active', detail: 'Reading your resume first' })
  })

  test('the thinking summary is the planning detail, even when it names a later stage', () => {
    expect(active('Planning: Matching the posting')).toEqual({ label: 'Plan the changes', state: 'active', detail: 'Matching the posting', thought: true })
    expect(active('Planning: The summary should lead with skills.')?.label).toBe('Plan the changes')
  })

  test('only the active step has a detail', () => {
    expect(tailorSteps('Rewriting experience (1 of 2)…', true, true).filter((s) => s.detail)).toHaveLength(1)
  })
})

describe('deriveTailorProgress', () => {
  const full = '{"summary":"x","experience":[{"job":0,"text":"a"}],"skills":"y","keywordMatch":{"tier1Covered":[]}}'

  test('follows the keys as they stream, staying on the check to the end', () => {
    expect(deriveTailorProgress('', 2)).toBe('Analyzing the job posting…')
    expect(deriveTailorProgress('{"summary":"x","experience":[{"job":0,"text":"a"},{"job":0,"text":"b"},{"job":1,', 2)).toBe('Rewriting experience (2 of 2)…')
    expect(deriveTailorProgress('{"proof":[{"asks":"experience","job":1},{"asks":"skills","job":0}', 2)).toBe('Analyzing the job posting…')
    expect(deriveTailorProgress(full.slice(0, -2), 2)).toBe('Checking it against your resume…')
    expect(deriveTailorProgress(full, 2)).toBe('Checking it against your resume…')
  })
})

describe('derivePlanningProgress', () => {
  test('shows the latest finished line, never one still streaming', () => {
    expect(derivePlanningProgress('')).toBe('')
    expect(derivePlanningProgress('**Matching the post')).toBe('')
    expect(derivePlanningProgress('**Matching the posting**\n\nThe posting asks')).toBe('Planning: Matching the posting')
    expect(derivePlanningProgress('**Matching the posting**\n\nThe posting asks for Kafka. The resume')).toBe('Planning: The posting asks for Kafka.')
    expect(derivePlanningProgress('Done? Next one')).toBe('Planning: Done?')
  })

  test('clips a long line', () => {
    const p = derivePlanningProgress(`${'word '.repeat(40)}end.\n`)
    expect(p.length).toBeLessThanOrEqual('Planning: '.length + 120)
    expect(p.endsWith('…')).toBe(true)
  })
})
