import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/changelog', () => ({ getLatestVersion: async () => '1.11.0' }))

const HOMEPAGE_DESCRIPTION = 'Tailor your resume to the job description, write a matching cover letter and answer job application questions, with an ATS match score. Free plan to start.'

async function render() {
  const { renderToStaticMarkup } = await import('react-dom/server')
  const { default: Page } = await import('./page')
  const html = renderToStaticMarkup(await Page())
  const jsonLd = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]))
  return { html, jsonLd }
}

describe('/chrome-extension', () => {
  it('has its own title and description, not the homepage\'s', async () => {
    const { metadata } = await import('./page')
    expect(metadata.title).toBe('Resume Tailor Chrome Extension')
    expect(metadata.description).toMatch(/Chrome extension/)
    expect(metadata.description).not.toBe(HOMEPAGE_DESCRIPTION)
    expect(metadata.alternates?.canonical).toBe('https://www.cover-me.dev/chrome-extension')
  }, 20_000)

  it('opens with a heading about the extension', async () => {
    const { html } = await render()
    expect(html).toMatch(/<h1[^>]*>[^<]*Chrome extension/)
  }, 20_000)

  it('links every job site that has its own page, and the full list at /for', async () => {
    const { html } = await render()
    const hrefs = [...html.matchAll(/href="(\/for[^"]*)"/g)].map((m) => m[1])
    expect(new Set(hrefs)).toEqual(new Set(['/for', '/for/linkedin', '/for/indeed', '/for/greenhouse', '/for/lever', '/for/workday', '/for/ashby', '/for/loxo']))
  }, 20_000)

  it('marks up the app and the questions it shows, and shows the rating it marks up', async () => {
    const { html, jsonLd } = await render()
    expect(jsonLd.find((b) => b['@type'] === 'SoftwareApplication')).toMatchObject({ softwareVersion: '1.11.0', aggregateRating: { ratingValue: 5 } })
    expect(html).toContain('5.0 on the Chrome Web Store')
    const faq = jsonLd.find((b) => b['@type'] === 'FAQPage')
    expect(faq.mainEntity.map((q: { name: string }) => q.name)).toEqual([
      'How do I install the Cover Me extension?',
      'Does it work on my phone?',
      'Does Cover Me fill in or submit my application?',
      'Is Cover Me free to use?',
      'Do I need an account to use Cover Me?',
    ])
    for (const q of faq.mainEntity) expect(html).toContain(`>${q.name.replaceAll("'", '&#x27;')}</h3>`)
  }, 20_000)

  it('links its permissions summary to the full list in the privacy policy', async () => {
    const { html } = await render()
    expect(html).toContain('Read and change your data on a number of websites')
    expect(html).toContain('href="/privacy#permissions"')
  }, 20_000)

  it('is in the sitemap with its own date', async () => {
    const { default: sitemap } = await import('../sitemap')
    expect(sitemap().find((e) => e.url === 'https://www.cover-me.dev/chrome-extension')?.lastModified).toBe('2026-12-07')
  })

  it('is linked from the site footer', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { SiteFooter } = await import('@/components/site/SiteFooter')
    expect(renderToStaticMarkup(SiteFooter())).toContain('href="/chrome-extension">Chrome extension</a>')
  })

  it('is listed in llms.txt', () => {
    expect(readFileSync(join(__dirname, '../../public/llms.txt'), 'utf8')).toContain('](https://www.cover-me.dev/chrome-extension)')
  })
})

describe('homepage FAQ', () => {
  it('still marks up every homepage question', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { Faq } = await import('@/components/landing/Faq')
    const { FAQ_ITEMS } = await import('@/components/landing/content')
    const html = renderToStaticMarkup(Faq({}))
    const faq = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)![1])
    expect(faq.mainEntity).toHaveLength(FAQ_ITEMS.length)
    expect(html).toContain('>Questions</h2>')
  })
})
