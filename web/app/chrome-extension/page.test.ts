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
  it('names the hidden copy of a Lever posting among the changes Cover Me makes to a page (#602)', async () => {
    const { html } = await render()
    expect(html).not.toMatch(/The only changes Cover Me makes to a page are/)
    expect(html).toMatch(/on a Lever application page, which leaves out the job description: Cover Me gets the posting from Lever and adds a hidden copy to the page/)
  }, 20_000)

  it('has its own title and description, not the homepage\'s', async () => {
    const { metadata } = await import('./page')
    expect(metadata.title).toBe('Resume Tailor Chrome Extension')
    expect(metadata.description).toMatch(/^Tailor your resume to the job posting/)
    expect(metadata.description!.length).toBeLessThanOrEqual(160)
    expect(metadata.description).not.toBe(HOMEPAGE_DESCRIPTION)
    expect(metadata.alternates?.canonical).toBe('https://www.cover-me.dev/chrome-extension')
  }, 20_000)

  it('opens with a heading that names Cover Me and the resume tailor Chrome extension', async () => {
    const { html } = await render()
    expect(html).toMatch(/<h1[^>]*>\s*Cover Me: the resume tailor Chrome extension\s*<\/h1>/)
  }, 20_000)

  it('asks its section headings as questions', async () => {
    const { html } = await render()
    const h2s = [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map((m) => m[1].replaceAll('&#x27;', "'"))
    expect(h2s).toEqual(expect.arrayContaining([
      'What does the extension do on a job posting?',
      'Why not just paste it into ChatGPT?',
      "Does it add skills you don't have?",
      'Which job sites does it work on?',
      'What can the extension read?',
    ]))
  }, 20_000)

  it('shows when it was updated and the latest extension version', async () => {
    const { html } = await render()
    expect(html).toContain('<time dateTime="2026-12-22">Updated December 22, 2026</time>')
    expect(html).toContain('Extension version 1.11.0')
  }, 20_000)

  it('links the ChatGPT comparison and the dated test it quotes', async () => {
    const { html } = await render()
    expect(html).toContain('href="/guides/cover-me-vs-chatgpt"')
    expect(html).toContain('href="/guides/best-ai-for-resume-tailoring"')
    expect(html).toContain('On November 26, 2026')
    expect(html).toContain('which runs this site')
  }, 20_000)

  // Guide pages load next/font, which doesn't run under vitest, so their source is read instead (#500).
  it.each(['best-chrome-extensions-for-job-applications', 'best-ai-for-resume-tailoring'])('is linked from the %s guide as the resume tailor Chrome extension', (slug) => {
    const src = readFileSync(join(__dirname, `../guides/${slug}/page.tsx`), 'utf8')
    expect(src).toContain('<Link href="/chrome-extension">resume tailor Chrome extension</Link>')
  })

  it.each([
    ['/for', '../for/page', {}],
    ['/for/linkedin', '../for/[board]/page', { params: Promise.resolve({ board: 'linkedin' }) }],
  ])('is linked from %s as the resume tailor Chrome extension', async (_, path, props) => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { default: Page } = await import(path)
    const html = renderToStaticMarkup(await Page(props))
    expect(html).toMatch(/<a [^>]*href="\/chrome-extension"[^>]*>resume tailor Chrome extension<\/a>/)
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
      'What is the best Chrome extension to tailor a resume to a job posting?',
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
    expect(sitemap().find((e) => e.url === 'https://www.cover-me.dev/chrome-extension')?.lastModified).toBe('2026-12-22')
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
