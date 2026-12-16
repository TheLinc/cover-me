import { describe, expect, test } from 'vitest'
import { answerChoices, answerLine, answeredItems, heldOnly, revisionContext, saveAnswers, unanswered, withAnswer } from './gap-answers'

describe('answerLine', () => {
  test('labels each answer so the model reads it the right way', () => {
    expect(answerLine('PMP', 'have')).toBe('Has: PMP')
    expect(answerLine('ACLS', 'getting', 'expected March 2027')).toBe('Getting (not held yet): ACLS, expected March 2027')
    expect(answerLine('ACLS', 'getting', '  ')).toBe('Getting (not held yet): ACLS')
    expect(answerLine('Redux', 'new')).toBe('New to (may name once, as something to take on): Redux')
    expect(answerLine('Kubernetes', 'leave')).toBe('Leave out (never name): Kubernetes')
  })
})

describe('withAnswer', () => {
  test('adds the line under what the user wrote', () => {
    expect(withAnswer('Referred by Jane Chen', 'PMP', 'Has: PMP')).toBe('Referred by Jane Chen\nHas: PMP')
    expect(withAnswer('', 'PMP', 'Has: PMP')).toBe('Has: PMP')
  })

  test('replaces an earlier answer for the same item, so About you holds one line for it', () => {
    const before = 'Referred by Jane Chen\nGetting (not held yet): PMP, expected May\nHas: Excel'
    expect(withAnswer(before, 'pmp', 'Has: PMP')).toBe('Referred by Jane Chen\nHas: Excel\nHas: PMP')
  })

  test("leaves the user's own lines that only mention the item", () => {
    expect(withAnswer('Studying for the PMP at night', 'PMP', 'Has: PMP')).toBe('Studying for the PMP at night\nHas: PMP')
  })
})

describe('answeredItems', () => {
  test('lists every item with an answer line, whatever the answer', () => {
    const context = 'Referred by Jane Chen\nHas: PMP\nGetting (not held yet): ACLS, expected March 2027\nNew to (may name once, as something to take on): Redux\nLeave out (never name): Kubernetes'
    expect(answeredItems(context)).toEqual(['PMP', 'ACLS', 'Redux', 'Kubernetes'])
  })
})

describe('heldOnly', () => {
  test('keeps what the user has and drops what they lack, for the tailored resume', () => {
    const context = 'Referred by Jane Chen\nHas: PMP\nGetting (not held yet): ACLS, expected March 2027\nNew to (may name once, as something to take on): Redux\nLeave out (never name): Kubernetes\nOffice Manager, Northwind: cut supply spend 12%'
    expect(heldOnly(context)).toBe('Referred by Jane Chen\nHas: PMP\nOffice Manager, Northwind: cut supply spend 12%')
  })
})

describe('answerChoices', () => {
  test('offers "Mention it" for a skill', () => {
    expect(answerChoices('Redux', 'Production experience with Redux and large-scale state management')).toEqual(['have', 'getting', 'new', 'leave'])
  })

  test('never offers "Mention it" for a credential or license', () => {
    expect(answerChoices('ACLS', 'Current BLS and ACLS certification required')).toEqual(['have', 'getting', 'leave'])
    expect(answerChoices('CPA', 'Active CPA license')).toEqual(['have', 'getting', 'leave'])
  })

  test('offers only "Leave it out" for a count of years', () => {
    expect(answerChoices('5+ years managing a team', '5+ years managing a team')).toEqual(['leave'])
  })
})

describe('withAnswer keeps the rest of About you as written', () => {
  test('keeps blank lines between the user\'s paragraphs', () => {
    expect(withAnswer('Referred by Jane Chen\n\nOpen to relocating\n', 'PMP', 'Has: PMP')).toBe('Referred by Jane Chen\n\nOpen to relocating\nHas: PMP')
  })
})

describe('saveAnswers', () => {
  test('replaces an item\'s earlier answer and adds a detail answer once', () => {
    const saved = saveAnswers('Has: Excel\nGetting (not held yet): PMP', [{ item: 'PMP', line: 'Has: PMP' }, { line: 'Office Manager, Northwind: cut supply spend 12%' }])
    expect(saved).toBe('Has: Excel\nHas: PMP\nOffice Manager, Northwind: cut supply spend 12%')
    expect(saveAnswers(saved, [{ line: 'Office Manager, Northwind: cut supply spend 12%' }])).toBe(saved)
  })
})

describe('unanswered', () => {
  test('matches the letter\'s item names to the tailor\'s, either way round', () => {
    expect(unanswered(['PMP certification', 'Jira'], 'Has: PMP')).toEqual(['Jira'])
    expect(unanswered(['PMP', 'Jira'], 'Has: PMP certification')).toEqual(['Jira'])
  })
})

describe('revisionContext', () => {
  test('sends the answers first, then the letter\'s own note, then About you, so a long About you can\'t push the answers past the server\'s cut', () => {
    expect(revisionContext('Referred by Jane Chen', 'Promoted to charge nurse in 2023', ['Has: ACLS', 'Why this job: closer to patients']))
      .toBe('Has: ACLS\n\nWhy this job: closer to patients\n\nPromoted to charge nurse in 2023\n\nReferred by Jane Chen')
    expect(revisionContext('', undefined, ['Has: ACLS'])).toBe('Has: ACLS')
  })
})
