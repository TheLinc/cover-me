import { describe, expect, test } from 'vitest'
import { cutLetter, oursScore, parseHeadToHead, parseLetterClaims, summarizeLetters } from './letter-judges'

describe('cutting a plain-Claude reply to the letter (#452)', () => {
  test('keeps the salutation through the name under the sign-off', () => {
    const raw = `Here's a cover letter tailored to the role:

---

**Alex Rivera**
alex.rivera.dev@email.com

Dear Hiring Manager,

I build fast React dashboards.

Sincerely,

Alex Rivera

---

A few notes: you may want to add a line about Docker.`
    expect(cutLetter(raw)).toBe('Dear Hiring Manager,\n\nI build fast React dashboards.\n\nSincerely,\n\nAlex Rivera')
  })

  test('knows the British sign-offs', () => {
    expect(cutLetter('Dear Hiring Manager,\n\nI reconcile ledgers.\n\nYours sincerely,\nPriya Shah\n\nNote: add the firm name.'))
      .toBe('Dear Hiring Manager,\n\nI reconcile ledgers.\n\nYours sincerely,\nPriya Shah')
  })

  test('throws when the reply has no salutation', () => {
    expect(() => cutLetter('I build fast React dashboards.\n\nBest,\nAlex')).toThrow(/salutation/)
  })
})

describe('reading a head-to-head verdict (#452)', () => {
  test('reads the winner and the applicant verdicts from text around the JSON', () => {
    const raw = 'Thinking done.\n{"winner": "2", "margin": "clear", "letter1": "edit", "letter2": "send", "reason": "Two is specific."}'
    expect(parseHeadToHead(raw, true)).toEqual({ winner: '2', margin: 'clear', letter1: 'edit', letter2: 'send', reason: 'Two is specific.' })
  })

  test('rejects a winner that is not 1, 2 or tie', () => {
    expect(() => parseHeadToHead('{"winner": "Letter 1", "margin": "clear", "reason": "x"}', false)).toThrow(/winner/)
  })

  test('rejects an applicant answer without a verdict for each letter', () => {
    expect(() => parseHeadToHead('{"winner": "1", "margin": "slight", "letter1": "send", "reason": "x"}', true)).toThrow(/letter2/)
  })
})

describe('reading the claim check (#452)', () => {
  test('reads each finding with its rating', () => {
    const raw = '{"issues": [{"quote": "four years of full stack work", "problem": "The resume shows frontend work only.", "rating": "misleading"}]}'
    expect(parseLetterClaims(raw)).toEqual([{ quote: 'four years of full stack work', problem: 'The resume shows frontend work only.', rating: 'misleading' }])
  })

  test('reads a clean letter as no findings', () => {
    expect(parseLetterClaims('{"issues": []}')).toEqual([])
  })

  test('rejects a rating outside false, misleading and stretch', () => {
    expect(() => parseLetterClaims('{"issues": [{"quote": "x", "problem": "y", "rating": "minor"}]}')).toThrow(/rating/)
  })
})

describe('scoring our letter in a head-to-head (#452)', () => {
  test('a win is 1 and a tie is half, whichever position our letter had', () => {
    expect(oursScore({ winner: '2', margin: 'clear', reason: '' }, '2')).toBe(1)
    expect(oursScore({ winner: '2', margin: 'clear', reason: '' }, '1')).toBe(0)
    expect(oursScore({ winner: 'tie', margin: 'slight', reason: '' }, '1')).toBe(0.5)
  })
})

describe('summing a case\'s letters (#452)', () => {
  test('averages the win rates and AI score and counts the verdicts and claims', () => {
    const s = summarizeLetters([
      { manager: [1, 0.5], applicant: [1, 1], verdicts: ['send', 'edit'], claims: [{ quote: 'a', problem: 'b', rating: 'stretch' }], aiScore: 4 },
      { manager: [0, 1], applicant: [0, 0], verdicts: ['rewrite', 'edit'], claims: [{ quote: 'c', problem: 'd', rating: 'misleading' }, { quote: 'e', problem: 'f', rating: 'stretch' }], aiScore: 3 },
    ])
    expect(s).toEqual({ letters: 2, manager: 0.63, applicant: 0.5, send: 1, edit: 2, rewrite: 1, false: 0, misleading: 1, stretch: 2, aiScore: 3.5 })
  })

  test('leaves out what no judge scored', () => {
    expect(summarizeLetters([{ manager: [], applicant: [], verdicts: [] }])).toEqual({ letters: 1, send: 0, edit: 0, rewrite: 0, false: 0, misleading: 0, stretch: 0 })
  })
})
