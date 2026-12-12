import { describe, expect, test } from 'vitest'
import { gapNotice, unaddedGaps } from './LetterGapNotice'

describe('gapNotice', () => {
  test('says the posting asks for what the chips show, so the names are not listed twice', () => {
    expect(gapNotice(['ACLS', 'Epic'], false)).toBe("Asked for, not on your resume. Add any you have:")
    expect(gapNotice(['ACLS', 'Epic', 'CCRN'], true)).toBe("Asked for, not on your resume. Add any you have:")
    expect(gapNotice(['ACLS'], false)).toBe("Asked for, not on your resume. Have it? Add it:")
  })

  test('says a short resume is short when nothing is missing', () => {
    expect(gapNotice([], true)).toBe('Your resume is short, so this letter has less to work with. A resume with more detail on scope and results gets a fuller letter.')
  })

  test('says nothing when neither check fires', () => {
    expect(gapNotice([], false)).toBeNull()
  })
})

describe('unaddedGaps', () => {
  test('leaves out items the note already mentions, however the user worded it', () => {
    expect(unaddedGaps(['AWS', 'Kafka', 'Epic'], 'Emphasize leadership\nI have AWS, certified in 2024\nused kafka at Initech')).toEqual(['Epic'])
  })
})
