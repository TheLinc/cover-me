import { describe, expect, it } from 'vitest'
import { changeLines } from './WhatChanged'

const none = { reworded: [], movedUp: 0, unchanged: 0, trimmed: 0, mentions: [] }
const pair = { from: 'a', to: 'b' }

describe('changeLines (#461)', () => {
  it('reads like the ticket asks: counts, keywords, summary', () => {
    expect(changeLines({ ...none, reworded: Array(6).fill(pair), movedUp: 2, unchanged: 3, summary: 'rewritten', mentions: ['Kubernetes', 'GitLab CI'] })).toEqual([
      '6 bullets reworded, 2 moved up, 3 unchanged',
      'Now mentions: Kubernetes, GitLab CI',
      'Summary rewritten for this job',
    ])
  })

  it('leaves out what is zero, and says one bullet in the singular', () => {
    expect(changeLines({ ...none, reworded: [pair], trimmed: 2, summary: 'added' })).toEqual([
      '1 bullet reworded, 2 left out',
      'Summary added for this job',
    ])
  })

  it('says when every bullet was kept as written', () => {
    expect(changeLines({ ...none, unchanged: 4 })).toEqual(['All 4 bullets kept as written'])
    expect(changeLines({ ...none, unchanged: 1 })).toEqual(['The one bullet kept as written'])
  })

  it('keeps a long keyword list to one line', () => {
    expect(changeLines({ ...none, mentions: ['A', 'B', 'C', 'D', 'E', 'F', 'G'] })).toEqual(['Now mentions: A, B, C, D, E and 2 more'])
  })
})
