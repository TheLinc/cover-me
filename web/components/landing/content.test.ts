import { describe, expect, it } from 'vitest'
import { FAQ_ITEMS } from './content'

describe('homepage FAQ', () => {
  it('says the ATS score shows the missing keywords, not matched ones, since matched ones are not stored (#19)', () => {
    const ats = FAQ_ITEMS.find((item) => item.q === 'What is the ATS match score?')
    expect(ats?.a).toMatch(/keywords you're missing/)
    expect(ats?.a).not.toMatch(/matched/i)
  })
})
