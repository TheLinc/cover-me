import { describe, expect, test } from 'vitest'
import { gapNotice, unaddedGaps } from './LetterGapNotice'

describe('gapNotice', () => {
  test('names the missing items and points to the note below', () => {
    expect(gapNotice(['ACLS', 'Epic'], false)).toBe("Your resume doesn't mention ACLS or Epic, which this posting asks for. Have any of them? Add them below and regenerate.")
    expect(gapNotice(['ACLS', 'Epic', 'CCRN'], true)).toBe("Your resume doesn't mention ACLS, Epic or CCRN, which this posting asks for. Have any of them? Add them below and regenerate.")
    expect(gapNotice(['ACLS'], false)).toBe("Your resume doesn't mention ACLS, which this posting asks for. Have it? Add it below and regenerate.")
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
