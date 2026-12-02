import { describe, expect, it } from 'vitest'
import type { ResumeChanges } from '../../lib/pdf/types'
import { changeLabel, changeRows, changeTotal } from './WhatChanged'

const none: ResumeChanges = { reworded: 0, movedUp: 0, unchanged: 0, trimmed: 0, bullets: [], mentions: [] }
const text = (c: ResumeChanges) => changeRows(c).map((r) => [r.count, r.text].filter((x) => x !== undefined).join(' '))

describe('changeRows (#461)', () => {
  const reworded = { at: 'Bookkeeper, Northwind', from: 'Filed returns', to: 'Filed quarterly returns' }
  const moved = { at: 'Bookkeeper, Northwind', to: 'Ran payroll', moved: true }
  const left = { at: 'Bookkeeper, Northwind', from: 'Answered phones' }

  it('gives each kind of change its own row, with the bullets behind it', () => {
    const rows = changeRows({ ...none, reworded: 1, movedUp: 1, trimmed: 1, unchanged: 3, bullets: [reworded, moved, left], summary: 'rewritten', mentions: ['Kubernetes'] })
    expect(rows.map((r) => r.key)).toEqual(['reworded', 'moved', 'trimmed', 'mentions', 'summary', 'kept'])
    expect(rows[0].bullets).toEqual([reworded])
    expect(rows[1].bullets).toEqual([moved])
    expect(rows[2].bullets).toEqual([left])
    expect(rows[3].chips).toEqual(['Kubernetes'])
  })

  it('reads plainly, one bullet in the singular', () => {
    expect(text({ ...none, reworded: 6, movedUp: 2, trimmed: 1, unchanged: 3, summary: 'added' })).toEqual([
      '6 bullets reworded',
      '2 moved up, most relevant first',
      '1 left out as less relevant',
      'Summary added for this job',
      '3 kept as written',
    ])
    expect(text({ ...none, reworded: 1 })).toEqual(['1 bullet reworded'])
  })

  it('says when every bullet was kept as written', () => {
    expect(text({ ...none, unchanged: 4 })).toEqual(['All 4 bullets kept as written'])
    expect(text({ ...none, unchanged: 1 })).toEqual(['The one bullet kept as written'])
  })

  it('counts the bullets a long resume could not list', () => {
    expect(changeRows({ ...none, reworded: 5, bullets: [reworded] })[0].more).toBe(4)
  })

  it('names skills added and removed, or just the new order', () => {
    const [row] = changeRows({ ...none, skills: { added: ['Gusto'], removed: ['Excel', 'Word'], reordered: true } })
    expect(row).toMatchObject({ text: 'Skills: 1 added, 2 removed, reordered', chips: ['Gusto'], removed: ['Excel', 'Word'] })
    expect(text({ ...none, skills: { added: [], removed: [], reordered: true } })).toEqual(['Skills reordered, most relevant first'])
  })

  it('keeps a long keyword list short, the rest behind a "more" chip', () => {
    const [row] = changeRows({ ...none, mentions: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] })
    expect(row).toMatchObject({ chips: ['A', 'B', 'C', 'D', 'E', 'F'], extra: ['G', 'H'] })
  })

  it('totals the changes for the closed card, not counting keywords the rewording brought in', () => {
    expect(changeTotal({ ...none, reworded: 6, movedUp: 2, trimmed: 1, unchanged: 3, summary: 'rewritten', headline: 'Payroll Specialist', skills: { added: ['Gusto'], removed: ['Excel'], reordered: true }, mentions: ['ADP', 'W-2s'] })).toBe(14)
    expect(changeLabel(1)).toBe('1 change')
    expect(changeLabel(12)).toBe('12 changes')
    expect(changeLabel(0)).toBe('No changes')
  })

  it('shows the new title line', () => {
    expect(text({ ...none, headline: 'Payroll Specialist' })).toEqual(['Title under your name: "Payroll Specialist"'])
  })
})
