import { afterEach, describe, expect, test, vi } from 'vitest'
import { getProfileLinks, linksInText, resetProfileLinks, resumeLinks, saveProfileLink, slotsFromLinks } from './profile-links'

describe('linksInText', () => {
  test('finds header links, keeps the full URL of a duplicate, and skips emails and tools', () => {
    const text = [
      'Ada Lovelace',
      'Engineer | React, Node.js/Express, next.js',
      'ada@mail.com | linkedin.com/in/ada | LinkedIn (https://www.linkedin.com/in/ada/) | github.com/ada.',
      'www.ada.dev',
      'EXPERIENCE',
    ].join('\n')
    expect(linksInText(text)).toEqual(['https://www.linkedin.com/in/ada/', 'github.com/ada', 'www.ada.dev'])
  })

  test('finds a site written as a bare domain, at the end of a sentence too', () => {
    expect(linksInText('Pat Lee\npat@mail.com | patlee.dev | linkedin.com/in/patlee\nPortfolio at patlee.ca.')).toEqual(['patlee.dev', 'linkedin.com/in/patlee', 'patlee.ca'])
  })

  test('finds links written with capitals', () => {
    expect(linksInText('Ada\nLinkedIn.com/in/ada | GitHub.com/ada')).toEqual(['LinkedIn.com/in/ada', 'GitHub.com/ada'])
    expect(linksInText('JANE DOE\nLINKEDIN.COM/IN/JANEDOE | WWW.JANEDOE.COM')).toEqual(['LINKEDIN.COM/IN/JANEDOE', 'WWW.JANEDOE.COM'])
  })

  test('a dotted email or a tech name is not a link', () => {
    expect(linksInText('Ada\nada.lovelace@gmail.com | ada.lovelace2024@mail.ca\nSkills: socket.io, ASP.NET, three.js, Vue.js/Nuxt')).toEqual([])
    expect(linksInText('Ada\nC#, ASP.NET/MVC, Socket.IO/Redis, VB.NET/C#, styles.css/SCSS, main.rs/Rust')).toEqual([])
  })

  test("an employer named in the summary is not the applicant's site", () => {
    expect(linksInText('Jane Doe\nOperations Manager | jane@x.com\nSUMMARY\nTen years at Amazon.com and Booking.com leading teams.')).toEqual([])
  })

  test('finds .net and GitHub Pages sites, but not .NET', () => {
    expect(linksInText('Alex\nalexsmith.net | alex.github.io | VB.NET')).toEqual(['alexsmith.net', 'alex.github.io'])
  })

  test('a separator with no spaces around it ends the link', () => {
    expect(linksInText('Ada\nlinkedin.com/in/ada•github.com/ada\nhttps://ada.dev—Toronto')).toEqual(['linkedin.com/in/ada', 'github.com/ada', 'https://ada.dev'])
  })

  test('reads only the top of the resume, except for a LinkedIn profile', () => {
    expect(linksInText(`Ada\n${'x'.repeat(1000)}\ngithub.com/ada/project`)).toEqual([])
    expect(linksInText(`Ada\nada.dev\n${'x'.repeat(1000)}\nCONTACT\nhttps://www.linkedin.com/in/ada. github.com/ada`)).toEqual(['ada.dev', 'https://www.linkedin.com/in/ada'])
    expect(linksInText(`Ada\n${'x'.repeat(784)} linkedin.com/in/jane-doe-12345 janedoe.com/portfolio`)).toEqual(['linkedin.com/in/jane-doe-12345'])
  })
})

test('resumeLinks prefers the parsed contact links', () => {
  const resume = { text: 'github.com/ada', filename: 'r.pdf', updatedAt: '', parsed: { links: ['ada.dev'] } } as never
  expect(resumeLinks(resume)).toEqual(['ada.dev'])
})

test("resumeLinks trusts a parse that found no contact links, so a project's link isn't offered", () => {
  const resume = { text: 'Ada\nTaskBoard: github.com/ada/taskboard', filename: 'r.pdf', updatedAt: '', parsed: { links: [] } } as never
  expect(resumeLinks(resume)).toEqual([])
})

test('resumeLinks reads the text when the parse has only a website', () => {
  const resume = { text: 'Ada\nwww.ada.dev | linkedin.com/in/ada', filename: 'r.pdf', updatedAt: '', parsed: { website: 'www.ada.dev' } } as never
  expect(resumeLinks(resume)).toEqual(['www.ada.dev', 'linkedin.com/in/ada'])
})

describe('slotsFromLinks', () => {
  test('puts LinkedIn in its own field wherever it sits, and the first two other links in the URL fields', () => {
    expect(slotsFromLinks(['ada.dev', 'https://ca.linkedin.com/in/ada', 'github.com/ada', 'ada.blog/x']))
      .toEqual({ linkedin: 'https://ca.linkedin.com/in/ada', url1: 'ada.dev', url2: 'github.com/ada' })
  })

  test('leaves fields empty when the resume has fewer links, and a lookalike domain is a URL', () => {
    expect(slotsFromLinks(['notlinkedin.com/ada'])).toEqual({ linkedin: '', url1: 'notlinkedin.com/ada', url2: '' })
  })
})

describe('getProfileLinks', () => {
  afterEach(() => vi.unstubAllGlobals())

  function fakeStorage(text: string) {
    const data: Record<string, unknown> = { resume: { text, filename: 'r.pdf', updatedAt: '' } }
    vi.stubGlobal('chrome', {
      storage: {
        local: {
          get: async (key: string) => ({ [key]: data[key] }),
          set: async (items: Record<string, unknown>) => { Object.assign(data, items) },
          remove: async (key: string) => { delete data[key] },
        },
      },
    })
  }

  test('an edited field keeps its value, even empty, while the others follow the resume', async () => {
    fakeStorage('Pat\nlinkedin.com/in/pat | pat.dev | github.com/pat')
    expect(await getProfileLinks()).toEqual({ links: { linkedin: 'linkedin.com/in/pat', url1: 'pat.dev', url2: 'github.com/pat' }, edited: false })
    await saveProfileLink('url1', '  ')
    await saveProfileLink('linkedin', ' linkedin.com/in/pat-lee ')
    expect(await getProfileLinks()).toEqual({ links: { linkedin: 'linkedin.com/in/pat-lee', url1: '', url2: 'github.com/pat' }, edited: true })
    await resetProfileLinks()
    expect((await getProfileLinks()).links.url1).toBe('pat.dev')
  })
})
