import { describe, expect, test } from 'vitest'
import { linksInText, resumeLinks, slotsFromLinks } from './profile-links'

describe('linksInText', () => {
  test('finds header links, keeps the full URL of a duplicate, and skips emails and tools', () => {
    const text = [
      'Ada Lovelace',
      'Engineer | React, Node.js',
      'ada@mail.com | linkedin.com/in/ada | LinkedIn (https://www.linkedin.com/in/ada/) | github.com/ada.',
      'www.ada.dev',
      'EXPERIENCE',
    ].join('\n')
    expect(linksInText(text)).toEqual(['https://www.linkedin.com/in/ada/', 'github.com/ada', 'www.ada.dev'])
  })

  test('reads only the top of the resume', () => {
    expect(linksInText(`Ada\n${'x'.repeat(1000)}\ngithub.com/ada/project`)).toEqual([])
  })
})

test('resumeLinks prefers the parsed contact links', () => {
  const resume = { text: 'github.com/ada', filename: 'r.pdf', updatedAt: '', parsed: { links: ['ada.dev'] } } as never
  expect(resumeLinks(resume)).toEqual(['ada.dev'])
})

test('resumeLinks reads the text when the parse has only a website', () => {
  const resume = { text: 'Ada\nwww.ada.dev | linkedin.com/in/ada', filename: 'r.pdf', updatedAt: '', parsed: { website: 'www.ada.dev' } } as never
  expect(resumeLinks(resume)).toEqual(['www.ada.dev', 'linkedin.com/in/ada'])
})

describe('slotsFromLinks', () => {
  test('puts LinkedIn in its own field wherever it sits, and the first two other links in the site fields', () => {
    expect(slotsFromLinks(['ada.dev', 'https://ca.linkedin.com/in/ada', 'github.com/ada', 'ada.blog/x']))
      .toEqual({ linkedin: 'https://ca.linkedin.com/in/ada', url1: 'ada.dev', url2: 'github.com/ada' })
  })

  test('leaves fields empty when the resume has fewer links, and a lookalike domain is a URL', () => {
    expect(slotsFromLinks(['notlinkedin.com/ada'])).toEqual({ linkedin: '', url1: 'notlinkedin.com/ada', url2: '' })
  })
})
