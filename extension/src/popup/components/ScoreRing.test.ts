import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ScoreRing, { matchLabel, scoreRose } from './ScoreRing'

const ring = (score: number, from?: number) => renderToStaticMarkup(createElement(ScoreRing, { score, from, grow: false }))

describe('ScoreRing gain pill', () => {
  it('shows any gain on the ring, however small', () => {
    expect(ring(78, 68)).toContain('title="Up from 68 before tailoring">+10</span>')
    expect(ring(72, 68)).toContain('>+4</span>')
    expect(ring(69, 68)).toContain('>+1</span>')
  })

  it('shows no pill when the score did not rise', () => {
    expect(ring(86, 86)).not.toContain('score-gain')
    expect(ring(60, 64)).not.toContain('score-gain')
  })

  it('shows no pill without a before score, as from an older backend or in the editor', () => {
    expect(ring(78)).not.toContain('score-gain')
  })
})

describe('ScoreRing gain pill entrance', () => {
  afterEach(() => vi.unstubAllGlobals())
  const growing = (reduceMotion: boolean) => {
    vi.stubGlobal('matchMedia', () => ({ matches: reduceMotion }))
    return renderToStaticMarkup(createElement(ScoreRing, { score: 78, from: 68 }))
  }

  it('pops in once the ring has counted up from the old score', () => {
    expect(growing(false)).toContain('class="score-gain score-gain-pop" style="animation-delay:800ms"')
  })

  it('shows at once when the ring does not count up', () => {
    expect(growing(true)).toContain('class="score-gain" aria-hidden')
    expect(ring(78, 68)).toContain('class="score-gain" aria-hidden')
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

describe('matchLabel (#455)', () => {
  it('names the score in words, at 80 and 60', () => {
    expect(matchLabel(92)).toBe('Strong match')
    expect(matchLabel(80)).toBe('Strong match')
    expect(matchLabel(79)).toBe('Good match')
    expect(matchLabel(60)).toBe('Good match')
    expect(matchLabel(59)).toBe('Partial match')
  })
})
