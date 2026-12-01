import { describe, expect, test } from 'vitest'
import { gapNotice } from './LetterGapNotice'

describe('gapNotice', () => {
  test('names the missing items', () => {
    expect(gapNotice(['ACLS', 'Epic'], false)).toBe("Your resume doesn't mention ACLS or Epic, which this posting asks for. Add them if you have them to get a stronger letter.")
    expect(gapNotice(['ACLS', 'Epic', 'CCRN'], true)).toBe("Your resume doesn't mention ACLS, Epic or CCRN, which this posting asks for. Add them if you have them to get a stronger letter.")
    expect(gapNotice(['ACLS'], false)).toBe("Your resume doesn't mention ACLS, which this posting asks for. Add it if you have it to get a stronger letter.")
  })

  test('says a short resume is short when nothing is missing', () => {
    expect(gapNotice([], true)).toBe('Your resume is short, so this letter has less to work with. More detail on scope and results gets a fuller letter.')
  })

  test('says nothing when neither check fires', () => {
    expect(gapNotice([], false)).toBeNull()
  })
})
