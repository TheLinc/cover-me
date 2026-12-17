import { describe, expect, it } from 'vitest'
import { newWords, skillsText } from './ChangesCard'

describe('newWords (#455)', () => {
  it('marks the words the rewrite added, joined into runs', () => {
    expect(newWords('Built a live dashboard used by 300 agents.', 'Built a real-time dashboard in React and TypeScript used by 300 agents.')).toEqual([
      { text: 'Built a', added: false },
      { text: 'real-time', added: true },
      { text: 'dashboard', added: false },
      { text: 'in React and TypeScript', added: true },
      { text: 'used by 300 agents.', added: false },
    ])
  })

  it('ignores case and punctuation when a word only moved its comma', () => {
    expect(newWords('Product engineer, 4 years', 'Product Engineer with 4 years')).toEqual([
      { text: 'Product Engineer', added: false },
      { text: 'with', added: true },
      { text: '4 years', added: false },
    ])
  })

  it('marks every word of a new line', () => {
    expect(newWords('Full-Stack Developer', 'Product Engineer')).toEqual([{ text: 'Product Engineer', added: true }])
  })
})

describe('skillsText (#455)', () => {
  const ties = ['SSE (via Mercure)', 'AI coding tools (via Claude Code)']

  it('names the first few added skills, counts the ties shown above and names what was removed', () => {
    const added = ['Next.js', 'PostgreSQL', 'Playwright', 'Vitest', 'Zod', ...ties]
    expect(skillsText({ added, removed: ['SEO', 'AEO'], reordered: true }, ties)).toBe('skills: added Next.js, PostgreSQL, Playwright and 2 more, plus the 2 above. Removed SEO and AEO.')
  })

  it('reads plainly with only ties, only removals or only a new order', () => {
    expect(skillsText({ added: ties.slice(0, 1), removed: [], reordered: false }, ties)).toBe('skills: added the one above.')
    expect(skillsText({ added: [], removed: ['SEO'], reordered: false }, ties)).toBe('skills: removed SEO.')
    expect(skillsText({ added: [], removed: [], reordered: true }, ties)).toBe('skills reordered, most relevant first')
  })
})
