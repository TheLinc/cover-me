import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import ScoreRing, { scoreRose } from './ScoreRing'

const ring = (score: number, from?: number) => renderToStaticMarkup(createElement(ScoreRing, { score, from, grow: false }))

describe('ScoreRing gain pill', () => {
  it('shows the gain on the ring when tailoring raised the score by 5 or more', () => {
    expect(ring(78, 68)).toContain('title="Up from 68 before tailoring">+10</span>')
    expect(ring(57, 52)).toContain('>+5</span>')
  })

  it('shows no pill when the score rose by less than 5', () => {
    expect(ring(72, 68)).not.toContain('score-gain')
    expect(ring(86, 86)).not.toContain('score-gain')
  })

  it('shows no pill without a before score, as from an older backend or in the editor', () => {
    expect(ring(78)).not.toContain('score-gain')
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
