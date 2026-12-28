import { describe, expect, it } from 'vitest'
import { nextLimit, requirementText, splitGaps, usedNote } from './GapChips'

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

describe('requirementText', () => {
  it('says a years gap to the user, not about them', () => {
    expect(requirementText('Requires 5+yr React/TypeScript, candidate ~4yr')).toEqual({ asks: 'They ask for 5+ years of React/TypeScript.', shows: 'Your resume shows about 4.', years: true })
    expect(requirementText('Requires 4 years, candidate ~2.5 years')).toEqual({ asks: 'They ask for 4 years.', shows: 'Your resume shows about 2.5.', years: true })
    expect(requirementText('Requires 2yr, candidate ~1yr')).toEqual({ asks: 'They ask for 2 years.', shows: 'Your resume shows about 1.', years: true })
  })

  it('says what the resume has against a named requirement', () => {
    expect(requirementText('OSHA 30: candidate has OSHA 10')).toEqual({ asks: 'They ask for OSHA 30.', shows: 'Your resume shows OSHA 10.', years: false })
    expect(requirementText('Elixir: candidate has none on resume')).toEqual({ asks: 'They ask for Elixir.', shows: "Your resume doesn't show it.", years: false })
  })

  it('keeps any other wording as the model wrote it', () => {
    expect(requirementText("Bachelor's degree in nursing required")).toEqual({ asks: "Bachelor's degree in nursing required", years: false })
  })
})

describe('usedNote (#455)', () => {
  it('turns tapped skills into a line of real experience, after what the user typed', () => {
    expect(usedNote(['zod'], '')).toBe('I have used zod.')
    expect(usedNote(['zod', 'RAG', 'Elixir'], '2yr GraphQL from freelance ')).toBe('2yr GraphQL from freelance\nI have used zod, RAG and Elixir.')
    expect(usedNote([], ' AWS cert in progress')).toBe('AWS cert in progress')
  })
})
