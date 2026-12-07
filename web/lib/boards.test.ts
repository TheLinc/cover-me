import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BOARDS, SUPPORTED_SITES } from './boards'

async function renderBoard(slug: string) {
  const { renderToStaticMarkup } = await import('react-dom/server')
  const { default: BoardPage } = await import('../app/for/[board]/page')
  const html = renderToStaticMarkup(await BoardPage({ params: Promise.resolve({ board: slug }) }))
  const jsonLd = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]))
  return { html, jsonLd }
}

describe('board pages', () => {
  it.each(BOARDS.map((b) => [b.slug, b] as const))('%s has its own lastmod in the sitemap', async (slug, b) => {
    const { default: sitemap } = await import('../app/sitemap')
    const entry = sitemap().find((e) => e.url === `https://www.cover-me.dev/for/${slug}`)
    expect(entry?.lastModified).toBe(b.updated)
  })

  it.each(BOARDS.map((b) => [b.slug, b] as const))('%s has a page title Google shows in full', (_, b) => {
    expect(`${b.metaTitle} | Cover Me`.length).toBeLessThanOrEqual(60)
  })

  it('shows when the page was updated and gives it as dateModified', async () => {
    const { html, jsonLd } = await renderBoard('linkedin')
    expect(html).toContain('<time dateTime="2026-11-24">Updated November 24, 2026</time>')
    expect(jsonLd.find((b) => b['@type'] === 'WebPage')).toMatchObject({
      url: 'https://www.cover-me.dev/for/linkedin',
      name: 'How to add a cover letter on LinkedIn',
      dateModified: '2026-11-24',
    })
  }, 20_000)

  it("cites LinkedIn's help page for how applying works, in a new tab", async () => {
    const { html } = await renderBoard('linkedin')
    const link = html.match(/<a ([^>]*)>LinkedIn&#x27;s help page<\/a>/)?.[1]
    expect(link).toContain('href="https://www.linkedin.com/help/linkedin/answer/a512388"')
    expect(link).toContain('target="_blank"')
    expect(link).toContain('rel="noopener noreferrer"')
  }, 20_000)

  // Agencies often leave their client's name off a Loxo posting (#192)
  it('tells Loxo applicants the letter goes to the agency when the posting names only the agency', async () => {
    const { html } = await renderBoard('loxo')
    expect(html).toContain('<h1')
    expect(html).toMatch(/recruiting agenc/i)
    expect(html).toContain('change the agency&#x27;s name everywhere it appears in the letter')
  }, 20_000)
})

describe('/for, the page listing every supported job site', () => {
  async function renderIndex() {
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { default: SupportedSitesPage } = await import('../app/for/page')
    return renderToStaticMarkup(SupportedSitesPage())
  }

  it('shows all twelve sites, linking the seven that have their own page', async () => {
    const html = await renderIndex()
    for (const name of ['LinkedIn', 'Indeed', 'Greenhouse', 'Lever', 'Workday', 'Ashby', 'BambooHR', 'Workable', 'Loxo', 'Rippling', 'Terminal', 'AppOne']) {
      expect(html).toMatch(new RegExp(`<h2[^>]*>${name}</h2>`))
    }
    const links = [...html.matchAll(/href="\/for\/([a-z]+)"/g)].map((m) => m[1])
    expect(new Set(links)).toEqual(new Set(['linkedin', 'indeed', 'greenhouse', 'lever', 'workday', 'ashby', 'loxo']))
  }, 20_000)

  // The extension's list decides which failed reads offer a bug report (#130)
  it('lists every site the extension reads', () => {
    const scrapers = readFileSync(join(__dirname, '../../extension/src/content/scrapers/index.ts'), 'utf8')
    const block = scrapers.match(/export const SUPPORTED_SITES = \{([^}]*)\}/)![1]
    const keys = [...block.matchAll(/(\w+)\s*:\s*'/g)].map((m) => m[1])
    expect(
      new Set(SUPPORTED_SITES.map((s) => s.name.toLowerCase())),
      'Each key of SUPPORTED_SITES in extension/src/content/scrapers/index.ts needs an entry in web/lib/boards.ts (its name, lowercased) and a logo in web/public/boards/',
    ).toEqual(new Set(keys))
  })

  it('lists every site that has its own page', async () => {
    const links = [...(await renderIndex()).matchAll(/href="\/for\/([a-z]+)"/g)].map((m) => m[1])
    expect(new Set(links)).toEqual(new Set(BOARDS.map((b) => b.slug)))
  }, 20_000)

  it('is in the sitemap', async () => {
    const { default: sitemap } = await import('../app/sitemap')
    expect(sitemap().map((e) => e.url)).toContain('https://www.cover-me.dev/for')
  })

  it('is linked from the homepage job-site strip', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { BoardsStrip } = await import('../components/landing/BoardsStrip')
    expect(renderToStaticMarkup(BoardsStrip())).toMatch(/<a [^>]*href="\/for"[^>]*>See all supported job sites<\/a>/)
  })

  it('lists Loxo, Rippling, Terminal and AppOne, which the homepage strip leaves out', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { BoardsStrip } = await import('../components/landing/BoardsStrip')
    const strip = renderToStaticMarkup(BoardsStrip())
    expect(strip).toContain('Workable')
    for (const name of ['Loxo', 'Rippling', 'Terminal', 'AppOne']) expect(strip).not.toContain(name)
  })
})

// These lists are typed by hand, so adding a site to SUPPORTED_SITES doesn't update them (#192)
describe('the homepage FAQ, structured data, About page and llms.txt name every supported site', () => {
  const names = SUPPORTED_SITES.map((s) => s.name)
  const expectAll = (where: string, text: string) => {
    const missing = names.filter((n) => !text.includes(n))
    expect(missing, `${where} doesn't name ${missing.join(', ')}. Add them, or every site in SUPPORTED_SITES (web/lib/boards.ts) if you added one there`).toEqual([])
  }

  it('the homepage FAQ', async () => {
    const { FAQ_ITEMS } = await import('../components/landing/content')
    expectAll('The homepage FAQ "What job boards does Cover Me support?"', FAQ_ITEMS.find((f) => f.q === 'What job boards does Cover Me support?')!.a.split('.')[0])
  })

  it('the structured data', async () => {
    const { jsonLdWebSite, jsonLdApp, jsonLdHowTo } = await import('./structured-data')
    expectAll('jsonLdWebSite in web/lib/structured-data.ts', JSON.stringify(jsonLdWebSite))
    expectAll('jsonLdApp in web/lib/structured-data.ts', JSON.stringify(jsonLdApp(null)))
    expectAll('jsonLdHowTo in web/lib/structured-data.ts', JSON.stringify(jsonLdHowTo))
  })

  it('the About page, with its site count', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { default: AboutPage } = await import('../app/about/page')
    const html = renderToStaticMarkup(AboutPage())
    expectAll('web/app/about/page.tsx', html)
    expect(html, `web/app/about/page.tsx should say "${names.length} job sites"`).toContain(`${names.length} job sites`)
  }, 20_000)

  it('llms.txt', () => {
    expectAll('web/public/llms.txt', readFileSync(join(__dirname, '../public/llms.txt'), 'utf8'))
  })
})
