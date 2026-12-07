import { describe, expect, it } from 'vitest'
import { unanswered } from '../../lib/gap-answers'
import { nextLimit, splitGaps } from './GapChips'

describe('splitGaps', () => {
  it('shows each unmet requirement once, apart from the keywords', () => {
    const gaps = ['Kubernetes', 'Go', 'Kubernetes (required)', 'Requires 4yr, candidate ~2.5yr']
    expect(splitGaps(gaps, ['Kubernetes (required)', 'Requires 4yr, candidate ~2.5yr'])).toEqual({
      requirements: ['Kubernetes (required)', 'Requires 4yr, candidate ~2.5yr'],
      keywords: ['Go'],
    })
  })

  it('keeps a result saved before requirements were recorded as one keyword list', () => {
    expect(splitGaps(['Go', 'RN license'])).toEqual({ requirements: [], keywords: ['Go', 'RN license'] })
  })

  it('drops a requirement an edit filled', () => {
    expect(splitGaps(['Go'], ['RN license'])).toEqual({ requirements: [], keywords: ['Go'] })
  })
})

function layout(widths: number[], limit: number, width = 230, button = 60): number[] {
  const items = limit < widths.length ? [...widths.slice(0, limit), button] : widths
  let x = 0, row = 0
  return items.map(w => {
    if (x > 0 && x + w > width) { row++; x = 0 }
    x += w + 6
    return row * 26
  })
}

function settle(widths: number[]): number {
  let limit = widths.length
  for (let i = 0; i < 50; i++) {
    const next = nextLimit(layout(widths, limit), limit)
    if (next === limit) return limit
    limit = next
  }
  throw new Error('did not settle')
}

describe('nextLimit', () => {
  it('shows everything when it fits in three rows', () => {
    expect(settle([90, 90, 90, 90, 90, 90])).toBe(6)
  })

  it('stops at three rows with room for the button', () => {
    const widths = Array(30).fill(90)
    const limit = settle(widths)
    const tops = layout(widths, limit)
    expect(new Set(tops).size).toBe(3)
    expect(limit).toBe(5)
  })

  it('handles one chip wider than a row', () => {
    const limit = settle([300, 300, 300, 300, 300])
    expect(new Set(layout([300, 300, 300, 300, 300], limit)).size).toBeLessThanOrEqual(3)
    expect(limit).toBe(2)
  })
})

describe('unanswered (#454)', () => {
  it('drops what the user answered under the letter or the resume, in any case', () => {
    expect(unanswered(['PMP', 'Jira', 'Agile'], 'Has: pmp\nLeave out (never name): Agile')).toEqual(['Jira'])
  })

  it('keeps every gap when About you has no answers', () => {
    expect(unanswered(['PMP', 'Jira'], 'Referred by Jane Chen. PMP study group.')).toEqual(['PMP', 'Jira'])
  })
})
