import { describe, expect, it } from 'vitest'
import { gainLine, scoreRose } from './ScoreRing'

describe('gainLine', () => {
  it('names the original score when tailoring raised it by 5 or more, however high it ends', () => {
    expect(gainLine(84, 52)).toBe('Up from 52 before tailoring.')
    expect(gainLine(57, 52)).toBe('Up from 52 before tailoring.')
    expect(gainLine(88, 80)).toBe('Up from 80 before tailoring.')
  })

  it('says nothing when the score rose by less than 5', () => {
    expect(gainLine(86, 86)).toBeNull()
    expect(gainLine(84, 81)).toBeNull()
    expect(gainLine(56, 52)).toBeNull()
  })

  it('says nothing without a before score, as from an older backend', () => {
    expect(gainLine(70, undefined)).toBeNull()
    expect(gainLine(undefined, 50)).toBeNull()
  })
})

describe('scoreRose', () => {
  it('is true when tailoring raised the score by 5 or more', () => {
    expect(scoreRose(57, 52)).toBe(true)
    expect(scoreRose(56, 52)).toBe(false)
    expect(scoreRose(84, undefined)).toBe(false)
    expect(scoreRose(undefined, 52)).toBe(false)
  })
})
