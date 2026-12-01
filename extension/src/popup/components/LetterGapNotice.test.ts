import { describe, expect, test } from 'vitest'
import { gapNotice, unaddedGaps } from './LetterGapNotice'

describe('gapNotice', () => {
  test('names the missing items and points to the note', () => {
    expect(gapNotice(['ACLS', 'Epic'], false)).toBe("Your resume doesn't mention ACLS or Epic, which this posting asks for. Have any of them? Add them to your note and regenerate.")
    expect(gapNotice(['ACLS', 'Epic', 'CCRN'], true)).toBe("Your resume doesn't mention ACLS, Epic or CCRN, which this posting asks for. Have any of them? Add them to your note and regenerate.")
    expect(gapNotice(['ACLS'], false)).toBe("Your resume doesn't mention ACLS, which this posting asks for. Have it? Add it to your note and regenerate.")
  })

  test('says a short resume is short when nothing is missing', () => {
    expect(gapNotice([], true)).toBe('Your resume is short, so this letter has less to work with. Add detail on scope and results to your note and regenerate.')
  })

  test('says nothing when neither check fires', () => {
    expect(gapNotice([], false)).toBeNull()
  })
})

describe('unaddedGaps', () => {
  test('leaves out items already added to the note', () => {
    expect(unaddedGaps(['AWS', 'Kafka'], 'Emphasize leadership\nI have AWS. Certified in 2024')).toEqual(['Kafka'])
  })
})
