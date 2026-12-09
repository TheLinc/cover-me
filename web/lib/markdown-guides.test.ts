import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { loadGuides, parseGuide } from './markdown-guides'

const article = (front: string, body = '') => `---\n${front}\n---\n${body}`
const FRONT = [
  'title: "A guide"',
  'date: 2026-07-08T15:00:00.000Z',
  'description: "What it covers"',
  'image: "/guides/a-guide.png"',
  'keywords:\n  - "a keyword"',
  'author: "Editorial Team"',
].join('\n')

describe('parseGuide', () => {
  it("reads ChatFeatured's front matter and splits the body at each H2", () => {
    const parsed = parseGuide('a-guide', article(FRONT, '# A guide\n\nIntro.\n\n## First\n\nOne.\n\n### Sub\n\nTwo.\n\n## Second\n\nThree.'))
    expect(parsed.guide).toEqual({
      slug: 'a-guide',
      title: 'A guide',
      description: 'What it covers',
      date: '2026-07-08',
      updated: undefined,
      image: '/guides/a-guide.png',
      imageAlt: 'A guide',
    })
    expect(parsed.intro).toBe('<p>Intro.</p>\n')
    expect(parsed.sections).toEqual([
      { title: 'First', html: '<p>One.</p>\n<h3>Sub</h3>\n<p>Two.</p>\n' },
      { title: 'Second', html: '<p>Three.</p>\n' },
    ])
  })

  it('drops raw HTML and script links', () => {
    const { intro } = parseGuide('a-guide', article(FRONT, '<script>alert(1)</script>\n\n[bad](javascript:alert(1)) [good](/guides) [web](https://example.com)'))
    expect(intro).not.toContain('<script')
    expect(intro).not.toContain('javascript:')
    expect(intro).toContain('<a href="/guides">good</a>')
    expect(intro).toContain('<a href="https://example.com">web</a>')
  })

  it('fails the build on a missing field or an image outside the site', () => {
    expect(() => parseGuide('a-guide', article(FRONT.replace('title: "A guide"', '')))).toThrow('missing title')
    expect(() => parseGuide('a-guide', article(FRONT.replace('/guides/a-guide.png', 'https://cdn.example.com/a.png')))).toThrow('image must be a file in web/public')
    expect(() => parseGuide('a-guide', article(FRONT.replace('2026-07-08', '2026-02-30')))).toThrow('not a date')
  })
})

describe('loadGuides', () => {
  it("refuses a slug that a hand-written guide already uses", () => {
    const dir = mkdtempSync(join(tmpdir(), 'guides-'))
    writeFileSync(join(dir, 'jobscan-review.md'), article(FRONT))
    expect(() => loadGuides(dir)).toThrow('same slug')
  })

  it('refuses a file name that is not a URL slug, and an image missing from web/public', () => {
    const dir = mkdtempSync(join(tmpdir(), 'guides-'))
    writeFileSync(join(dir, 'A Guide.md'), article(FRONT))
    expect(() => loadGuides(dir)).toThrow('lowercase words joined by hyphens')
    const other = mkdtempSync(join(tmpdir(), 'guides-'))
    writeFileSync(join(other, 'a-guide.md'), article(FRONT))
    expect(() => loadGuides(other)).toThrow('no image at web/public/guides/a-guide.png')
  })

  it('reads nothing when the folder is missing', () => {
    expect(loadGuides(join(tmpdir(), 'no-such-guides-folder'))).toEqual([])
  })
})
