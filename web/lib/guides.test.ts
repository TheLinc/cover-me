import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement as h } from 'react'
import type { Metadata } from 'next'
import { describe, expect, it, vi } from 'vitest'
import JSZip from 'jszip'
import { ATS_RESUME_TEMPLATE } from './ats-resume-template'
import { GUIDES, newestFirst, readingMinutes, slugify } from './guides'
import { ALL_GUIDES, MARKDOWN_GUIDES } from './markdown-guides'
import { buildResumeDocx } from './pdf/resume-docx'

vi.mock('next/font/google', () => ({ Source_Serif_4: () => ({ className: '' }) }))

describe('slugify', () => {
  it('turns a guide heading into a stable anchor id', () => {
    expect(slugify('What counts as a good ATS score?')).toBe('what-counts-as-a-good-ats-score')
    expect(slugify('Is Teal+ worth it? A Teal review')).toBe('is-teal-worth-it-a-teal-review')
    expect(slugify('3 resume layouts that broke a real ATS')).toBe('3-resume-layouts-that-broke-a-real-ats')
    expect(slugify('What’s free, and what isn’t')).toBe('whats-free-and-what-isnt')
  })
})

describe('readingMinutes', () => {
  const words = (n: number) => Array(n).fill('word').join(' ')

  it('counts words in nested elements at 230 a minute, rounded up', () => {
    const body = [
      h('p', { key: 1 }, words(200), h('a', { href: '#' }, words(30))),
      h('ul', { key: 2 }, h('li', null, words(229)), h('li', null, h('strong', null, 'one'))),
    ]
    expect(readingMinutes(body)).toBe(2)
    expect(readingMinutes([body, 'two'])).toBe(3)
  })

  it("counts a guide prompt's prompt, answer and check", () => {
    const Prompt = () => null
    const step = h(Prompt, { prompt: words(230), answer: words(230), check: h('em', null, 'one') })
    expect(readingMinutes(step)).toBe(3)
  })

  it('never shows less than one minute', () => {
    expect(readingMinutes(h('p', null, 'Short.'))).toBe(1)
    expect(readingMinutes(null)).toBe(1)
  })
})

describe('newestFirst', () => {
  const guide = (slug: string, date: string, updated?: string) => ({ slug, date, updated })

  it('orders by last update, newest first, and a newer publish date wins a tie', () => {
    const guides = [
      guide('old', '2026-07-06', '2026-10-29'),
      guide('updated-late', '2026-10-29', '2026-11-09'),
      guide('never-updated', '2026-10-31'),
      guide('published-late', '2026-11-09'),
    ]
    expect(newestFirst(guides).map((g) => g.slug)).toEqual(['published-late', 'updated-late', 'never-updated', 'old'])
  })

  it('returns a copy and leaves the input in its order', () => {
    const guides = [guide('a', '2026-01-01'), guide('b', '2026-02-01')]
    newestFirst(guides)
    expect(guides.map((g) => g.slug)).toEqual(['a', 'b'])
  })
})

describe('guide text files', () => {
  it('check out with LF line endings on every machine, since the pages split them on a bare newline', () => {
    const files = execFileSync('git', ['ls-files', 'public/guides/*.txt'], { encoding: 'utf8' }).trim().split('\n')
    expect(files.length).toBeGreaterThan(50)
    const attrs = execFileSync('git', ['check-attr', 'eol', '--', ...files], { encoding: 'utf8' }).trim().split('\n')
    expect(attrs.filter((line) => !line.endsWith(': eol: lf'))).toEqual([])
  })
})

describe('GUIDES', () => {
  const llms = readFileSync(join(__dirname, '../public/llms.txt'), 'utf8')

  it('the resume tailoring guide line in llms.txt names every tool in its results table', () => {
    const page = readFileSync(join(__dirname, '../app/guides/best-ai-for-resume-tailoring/page.tsx'), 'utf8')
    const table = page.slice(page.indexOf('const RESUMES = ['), page.indexOf(']', page.indexOf('const RESUMES = [')))
    const tools = [...table.matchAll(/tool: '([^']+)'/g)].map((m) => m[1])
    const line = llms.split('\n').find((l) => l.includes('/guides/best-ai-for-resume-tailoring)'))
    expect(tools.length).toBeGreaterThanOrEqual(8)
    for (const tool of tools) expect(line).toContain(tool)
  })

  it.each(GUIDES.map((g) => g.slug))('%s has a page and a line in llms.txt', (slug) => {
    expect(existsSync(join(__dirname, '../app/guides', slug, 'page.tsx'))).toBe(true)
    expect(llms).toContain(`https://www.cover-me.dev/guides/${slug})`)
  })

  it.each(GUIDES.map((g) => g.slug))('%s is in the sitemap', async (slug) => {
    const { default: sitemap } = await import('../app/sitemap')
    expect(sitemap().map((e) => e.url)).toContain(`https://www.cover-me.dev/guides/${slug}`)
  })

  it.each(GUIDES.map((g) => [g.slug, g] as const))('%s has a hero image in public/ and alt text', (_, g) => {
    expect(existsSync(join(__dirname, '../public', g.image))).toBe(true)
    expect(g.imageAlt.length).toBeGreaterThan(20)
  })

  it.each(GUIDES.map((g) => [g.slug, g] as const))('%s has a page title that differs from its H1', async (slug, g) => {
    const { metadata } = (await import(`../app/guides/${slug}/page.tsx`)) as { metadata: Metadata }
    const t = metadata.title
    const title = typeof t === 'string' ? t : t && 'absolute' in t ? t.absolute : undefined
    expect(title).toBeTruthy()
    const plain = (s: string) => s.replace(/ \| Cover Me$/, '').toLowerCase()
    expect(plain(title!)).not.toBe(plain(g.title))
  }, 20_000)

  it.each(GUIDES.map((g) => g.slug))('%s has a meta description short enough to show whole in search results', async (slug) => {
    const { metadata } = (await import(`../app/guides/${slug}/page.tsx`)) as { metadata: Metadata }
    expect(typeof metadata.description).toBe('string')
    expect((metadata.description as string).length).toBeLessThanOrEqual(160)
  }, 20_000)

  it.each(MARKDOWN_GUIDES.map((g) => g.guide.slug))('%s has a meta description short enough to show whole in search results', async (slug) => {
    const { generateMetadata } = (await import('../app/guides/[slug]/page')) as { generateMetadata: (p: { params: Promise<{ slug: string }> }) => Promise<Metadata> }
    const { description } = await generateMetadata({ params: Promise.resolve({ slug }) })
    expect(typeof description).toBe('string')
    expect((description as string).length).toBeLessThanOrEqual(160)
  }, 20_000)
})

describe('prompts in guides', () => {
  const PROMPT_START = /^(Here is|Here's|I'm applying|I am applying|Use|Don't|Do not|Write|Tailor|Rewrite|List|Check|Add|Pick|Now|Compare|Find|Tell|Make|Keep)\b/
  const QUOTED = [/&ldquo;(.+?)&rdquo;/g, /“(.+?)”/g, /\\"(.+?)\\"/g, /(?<=[A-Za-z,] |\()"([^"\n]+?)"/g]
  const sources: [string, string][] = [
    ...readdirSync('app/guides')
      .filter((dir) => existsSync(join('app/guides', dir, 'page.tsx')))
      .map((dir): [string, string] => [dir, readFileSync(join('app/guides', dir, 'page.tsx'), 'utf8')]),
    ...readdirSync('content/guides')
      .filter((file) => file.endsWith('.md'))
      .map((file): [string, string] => [file, readFileSync(join('content/guides', file), 'utf8')]),
  ]

  it('sets apart every prompt a reader would copy instead of quoting it inside a sentence', () => {
    const inline = sources.flatMap(([name, text]) =>
      QUOTED.flatMap((re) => [...text.matchAll(re)].map((m) => m[1].replace(/&rsquo;/g, "'").replace(/\\'/g, "'")))
        .filter((quote) => quote.length > 80 && PROMPT_START.test(quote) && /\bmy\b/.test(quote))
        .map((quote) => `${name}: "${quote.slice(0, 70)}…"`),
    )
    expect(
      inline,
      'A prompt quoted inside a sentence is hard to pick out. Put a whole prompt in <GuidePrompt>, or a prompt inside an answer in <GuideQuote>, both from components/site/GuideArticle.tsx. For a FAQ answer, give the item a `display` that uses <GuideQuote> and keep its plain `text` for the structured data. In a markdown guide, use a > blockquote. A one-line request under 80 characters can stay inline.',
    ).toEqual([])
  })
})

describe('moved guides', () => {
  it.each(['aiapply', 'jobscan', 'teal'])('the old %s comparison redirects permanently to its review', async (tool) => {
    const { default: config } = await import('../next.config')
    const redirects = (await config.redirects?.()) ?? []
    const to = `${tool}-review`
    expect(redirects).toContainEqual({ source: `/guides/cover-me-vs-${tool}`, destination: `/guides/${to}`, permanent: true })
    expect(GUIDES.map((g) => g.slug)).toContain(to)
  }, 20_000)
})

describe('internal links', () => {
  const root = join(__dirname, '..')
  const files = ['app', 'components']
    .flatMap((dir) => readdirSync(join(root, dir), { recursive: true, encoding: 'utf8' }).map((f) => join(dir, f)))
    .filter((f) => f.endsWith('.tsx'))
    .map((file) => ({ file, text: readFileSync(join(root, file), 'utf8') }))

  it('every link to a guide points at a guide that exists', () => {
    const slugs = new Set(ALL_GUIDES.map((g) => g.slug))
    const libFiles = readdirSync(join(root, 'lib'))
      .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
      .map((f) => ({ file: join('lib', f), text: readFileSync(join(root, 'lib', f), 'utf8') }))
    const markdown = MARKDOWN_GUIDES.map((g) => ({ file: `content/guides/${g.guide.slug}.md`, text: [g.intro, ...g.sections.map((s) => s.html)].join('') }))
    const broken = [...files, ...libFiles, ...markdown].flatMap(({ file, text }) =>
      [...text.matchAll(/["']\/guides\/([a-z0-9-]+)["'#]/g)].filter((m) => !slugs.has(m[1])).map((m) => `${file}: /guides/${m[1]}`),
    )
    expect(broken).toEqual([])
  })

  it.each(['aiapply-review', 'free-jobscan-alternatives', 'use-your-own-api-key-for-cover-letters', 'jobright-review', 'how-to-answer-job-application-questions', 'careerflow-review', 'teal-alternatives', 'simplify-copilot-alternatives', 'chatgpt-vs-claude-for-resume-tailoring', 'best-chrome-extensions-for-job-applications', 'best-ai-for-resume-tailoring', 'best-ai-cover-letter-generators', 'ai-cover-letter-tools-judged-by-ai', 'best-free-ats-resume-checkers', 'gemini-for-resume-tailoring', 'ai-cover-letter-sounds-robotic', 'best-tools-for-job-seekers-after-a-layoff', 'jobwizard-shutting-down'])(
    '%s is linked from at least two other pages, besides the /guides index',
    (slug) => {
      const own = join('app', 'guides', slug, 'page.tsx')
      const linking = files.filter(({ file, text }) => file !== own && text.includes(`href="/guides/${slug}"`))
      expect(linking.length).toBeGreaterThanOrEqual(2)
    },
  )
})

const opening = async (slug: string) => {
  const { renderToStaticMarkup } = await import('react-dom/server')
  const page = MARKDOWN_GUIDES.some((g) => g.guide.slug === slug)
    ? await (await import('../app/guides/[slug]/page')).default({ params: Promise.resolve({ slug }) })
    : h((await import(`../app/guides/${slug}/page.tsx`)).default)
  const html = renderToStaticMarkup(page)
  return html.match(/<h1[^>]*>[\s\S]*?<\/h1>\s*<p[^>]*>([\s\S]*?)<\/p>/)![1].replace(/<[^>]+>/g, '').trim()
}

describe('every guide opening', () => {
  it.each(ALL_GUIDES.map((g) => g.slug))('%s is 45 words or fewer and says we make Cover Me when it names it', async (slug) => {
    const text = await opening(slug)
    const words = text.split(/\s+/).length
    expect(words, `/guides/${slug} opens with ${words} words: "${text}". Cut it to 45 or fewer and answer the title's question in the first sentence.`).toBeLessThanOrEqual(45)
    if (text.includes('Cover Me')) expect(text, `/guides/${slug} names Cover Me in its opening without saying we make it.`).toMatch(/Cover Me, which we make|We make Cover Me/)
  }, 20_000)
})

describe('the application questions guide', () => {
  const slug = 'how-to-answer-job-application-questions'

  it('has one FAQ entry for each question it covers', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { default: Page } = await import(`../app/guides/${slug}/page.tsx`)
    const html = renderToStaticMarkup(h(Page))
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]))
    const faq = blocks.find((b) => b['@type'] === 'FAQPage')
    expect(faq.mainEntity.map((q: { name: string }) => q.name)).toEqual([
      'How do you answer "Why are you interested in this position?"',
      'How do you answer "Why do you want to work here?"',
      'How do you answer "Tell us about yourself" on a job application?',
      'What should you put for desired salary on a job application?',
      'What should you put for reason for leaving on a job application?',
    ])
  }, 20_000)

  it('never calls answers autofill or auto-apply (#305)', () => {
    const source = readFileSync(join(__dirname, '../app/guides', slug, 'page.tsx'), 'utf8')
    expect(source).not.toMatch(/autofill|auto-apply/i)
  })
})

describe('the Workday application status guide', () => {
  const slug = 'workday-application-status'
  const render = async () => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { default: Page } = await import(`../app/guides/${slug}/page.tsx`)
    return renderToStaticMarkup(h(Page))
  }

  it('has one H1 naming "Workday application status" and a full page title under 60 characters', async () => {
    const html = await render()
    const h1s = [...html.matchAll(/<h1[^>]*>(.*?)<\/h1>/g)].map((m) => m[1])
    expect(h1s).toHaveLength(1)
    expect(h1s[0]).toMatch(/Workday application status/i)
    const { metadata } = (await import(`../app/guides/${slug}/page.tsx`)) as { metadata: Metadata }
    expect(`${metadata.title} | Cover Me`.length).toBeLessThan(60)
  }, 20_000)

  it('cites a linked HR or Workday source on every row of the status table', async () => {
    const html = await render()
    const rows = [...html.matchAll(/<tbody>(.*?)<\/tbody>/g)].flatMap((m) => m[1].split('</tr>').filter(Boolean))
    expect(rows.length).toBeGreaterThanOrEqual(4)
    for (const row of rows) expect(row).toMatch(/<a href="https:\/\/(hr\.wisc\.edu|www\.washington\.edu|hr\.uw\.edu|doc\.workday\.com|info\.montgomerycollege\.edu)\//)
  }, 20_000)

  it('links to /for/workday, and /for/workday links back', async () => {
    expect(await render()).toContain('href="/for/workday"')
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { default: BoardPage } = await import('../app/for/[board]/page')
    const board = renderToStaticMarkup(await BoardPage({ params: Promise.resolve({ board: 'workday' }) }))
    expect(board).toContain(`href="/guides/${slug}"`)
  }, 20_000)

  it('answers the status questions people search for in its FAQ markup', async () => {
    const html = await render()
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]))
    const faq = blocks.find((b) => b['@type'] === 'FAQPage')
    expect(faq.mainEntity.map((q: { name: string }) => q.name)).toEqual([
      'What does "Completed" mean on a Workday application?',
      'Does Workday tell you when you are rejected?',
      'What does "In Progress" mean on Workday?',
      'Is "In Progress" a good sign on Workday?',
      'What does "Submitted" mean on Workday?',
    ])
  }, 20_000)
})

describe('the Greenhouse application status guide', () => {
  const slug = 'greenhouse-application-status'
  const render = async () => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { default: Page } = await import(`../app/guides/${slug}/page.tsx`)
    return renderToStaticMarkup(h(Page))
  }

  it('has one H1 naming "Greenhouse application status" and a full page title under 60 characters', async () => {
    const html = await render()
    const h1s = [...html.matchAll(/<h1[^>]*>(.*?)<\/h1>/g)].map((m) => m[1])
    expect(h1s).toHaveLength(1)
    expect(h1s[0]).toMatch(/Greenhouse application status/i)
    const { metadata } = (await import(`../app/guides/${slug}/page.tsx`)) as { metadata: Metadata }
    expect(`${metadata.title} | Cover Me`.length).toBeLessThan(60)
  }, 20_000)

  it('puts the 4-day Inactive rule in the lede and the TL;DR, with a description Google shows whole', async () => {
    const html = await render()
    const lede = html.match(/<h1[^>]*>.*?<\/h1>\s*<p[^>]*>(.*?)<\/p>/)![1]
    const tldr = html.split('id="tldr"')[1].split('</ul>')[0]
    for (const text of [lede, tldr]) expect(text).toMatch(/Inactive 4 days after the rejection/)
    const { metadata } = (await import(`../app/guides/${slug}/page.tsx`)) as { metadata: Metadata }
    expect((metadata.description as string).length).toBeLessThanOrEqual(155)
  }, 20_000)

  it('cites a Greenhouse help page on every status row and on the stage table', async () => {
    const html = await render()
    const source = /<a href="https:\/\/support\.greenhouse\.io\/hc\/en-us\/articles\/\d+-[^"]+"/
    const [statusTable, stageTable] = [...html.matchAll(/<figure.*?<\/figure>/g)].map((m) => m[0])
    const rows = statusTable.split('<tbody>')[1].split('</tr>').filter((r) => r.includes('<td'))
    expect(rows.map((r) => r.match(/<td[^>]*>(.*?)<\/td>/)?.[1])).toEqual(['Active', 'Inactive', 'Not sharing updates'])
    for (const row of rows) expect(row).toMatch(source)
    expect(stageTable).toContain('In review')
    expect(stageTable.split('<figcaption')[1]).toMatch(source)
  }, 20_000)

  it('links to /for/greenhouse, and /for/greenhouse and the Workday status guide link back', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    expect(await render()).toContain('href="/for/greenhouse"')
    const { default: BoardPage } = await import('../app/for/[board]/page')
    const board = renderToStaticMarkup(await BoardPage({ params: Promise.resolve({ board: 'greenhouse' }) }))
    expect(board).toContain(`href="/guides/${slug}"`)
    const { default: Workday } = await import('../app/guides/workday-application-status/page')
    expect(renderToStaticMarkup(h(Workday))).toContain(`href="/guides/${slug}"`)
  }, 20_000)

  it('answers the status questions people search for in its FAQ markup', async () => {
    const html = await render()
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]))
    const faq = blocks.find((b) => b['@type'] === 'FAQPage')
    expect(faq.mainEntity.map((q: { name: string }) => q.name)).toEqual([
      'What does "Inactive" mean on a Greenhouse application?',
      'Does Greenhouse tell you when you are rejected?',
      'What does "Active" mean on Greenhouse?',
      'What does "In review" mean on Greenhouse?',
      'What does "Not sharing updates" mean on MyGreenhouse?',
    ])
  }, 20_000)
})

describe('the Teal alternatives guide', () => {
  const slug = 'teal-alternatives'
  const render = async () => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { default: Page } = await import(`../app/guides/${slug}/page.tsx`)
    return renderToStaticMarkup(h(Page))
  }
  const section = (html: string, id: string) => html.split(`<h2 id="${id}"`)[1].split('<h2')[0]

  it('opens with a pick for each need, Cover Me first and named as ours', async () => {
    expect(await opening(slug)).toMatch(/^To tailor your resume to each job posting, use Cover Me, which we make.*Huntr.*Simplify Copilot/)
  }, 20_000)

  it('asks whether a Teal alternative tailors your resume to each job posting, and answers yes', async () => {
    const body = section(await render(), 'is-there-a-teal-alternative-that-tailors-your-resume-to-each-job-posting')
    expect(body).toMatch(/<p>Yes\. Cover Me/)
    expect(body).toMatch(/Huntr.*2 tailored resumes/)
  }, 20_000)

  it("closes with a list that says what Cover Me's board leaves out", async () => {
    const items = section(await render(), 'which-teal-alternative-should-you-use').match(/<li>.*?<\/li>/g) ?? []
    expect(items.length).toBeGreaterThanOrEqual(3)
    expect(items.join('')).toMatch(/board holds every job you make a letter or resume for.*t save jobs for later/)
  }, 20_000)
})

describe('the JobWizard shutdown guide', () => {
  const slug = 'jobwizard-shutting-down'
  const render = async (of = slug) => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { default: Page } = await import(`../app/guides/${of}/page.tsx`)
    return renderToStaticMarkup(h(Page))
  }

  it('gives the last day to ask for your data, the address to email and the closing date', async () => {
    const text = (await render()).replace(/<[^>]+>/g, '')
    expect(text).toContain('January 9, 2027')
    expect(text).toContain('10:59 a.m. Eastern, 7:59 a.m. Pacific')
    expect(text).toContain('January 10, 2027')
    expect(text).toContain('support@jobwizard.ai')
    expect(text).toContain('@apply.jobwizard.ai')
    expect(readFileSync('public/llms.txt', 'utf8')).toContain('January 9, 2027, at 10:59 a.m. Eastern')
  }, 20_000)

  it('says Cover Me does not fill in forms', async () => {
    expect((await render()).replace(/<[^>]+>/g, '')).toMatch(/Cover Me (doesn(\u2019|&#x27;)t|does not) fill in/)
  }, 20_000)

  it.each([
    ['best-chrome-extensions-for-job-applications', 'Eight', 8],
    ['simplify-copilot-alternatives', 'Six', 7],
  ])('%s counts its tools as %s, matching the %i rows in its table', async (of, count, rows) => {
    const table = (await render(of)).match(/<tbody>(.*?)<\/tbody>/)![1]
    expect(table.match(/<tr/g)).toHaveLength(rows)
    expect(GUIDES.find((g) => g.slug === of)!.description).toContain(`${count} `)
  }, 20_000)

  it.each(['best-chrome-extensions-for-job-applications', 'simplify-copilot-alternatives', 'best-ai-cover-letter-generators', 'ai-cover-letter-tools-judged-by-ai'])(
    '%s links to it and no longer sends readers to sign up for JobWizard',
    async (of) => {
      const html = await render(of)
      expect(html).toContain('href="/guides/jobwizard-shutting-down"')
      expect(html).not.toMatch(/href="https:\/\/(jobwizard\.ai|chromewebstore\.google\.com\/detail\/jobwizard)/)
      expect(html).not.toMatch(/JobWizard[^.<]{0,60}\b30\b|JobWizard(['\u2019]s free plan| is the closest)/)
    },
    20_000,
  )
})

describe('the AI cover letter generators guide', () => {
  const slug = 'best-ai-cover-letter-generators'
  const render = async () => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { default: Page } = await import(`../app/guides/${slug}/page.tsx`)
    return renderToStaticMarkup(h(Page))
  }

  it("matches its plain writing table to the study's published judge answers", async () => {
    const html = await render()
    const ids = { 'Cover Me': 'cover-me', Claude: 'claude', Enhancv: 'enhancv', JobWizard: 'job-wizard', Teal: 'teal', Jobright: 'jobright', Gemini: 'gemini', ChatGPT: 'chatgpt' }
    const rounds = [1, 2].map((round) => {
      const judges: Record<string, Record<string, { reply: string }>> = JSON.parse(
        readFileSync(join(__dirname, `../public/guides/ai-cover-letter-tools-judged-by-ai/judge-answers-round-${round}.json`), 'utf8'),
      )
      const tally: Record<string, [number, number]> = {}
      for (const [key, { reply }] of Object.values(judges).flatMap((j) => Object.entries(j))) {
        const [kind, , , tool, order] = key.split('|')
        if (kind !== 'pair') continue
        const answer = reply.slice(reply.search(/"q"\s*:\s*"L6"/))
        const [a, b] = ['A', 'B'].map((side) => answer.match(new RegExp(`"${side}"\\s*:\\s*"(yes|no)"`))![1])
        const [coverMe, other] = order === 'cm-first' ? [a, b] : [b, a]
        for (const [id, said] of [['cover-me', coverMe], [tool, other]]) {
          tally[id] ??= [0, 0]
          tally[id][1]++
          if (said === 'yes') tally[id][0]++
        }
      }
      return tally
    })
    const text = html.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|')
    for (const [name, id] of Object.entries(ids)) {
      expect(text).toContain(`|${name}|${rounds.map((r) => r[id].join(' of ')).join('|')}|`)
    }
  }, 20_000)

  it('has a page title naming the best AI cover letter generators and the year, under 60 characters', async () => {
    const { metadata } = (await import(`../app/guides/${slug}/page.tsx`)) as { metadata: Metadata }
    const t = metadata.title as { absolute: string }
    expect(t.absolute).toMatch(/Best AI Cover Letter Generators/)
    expect(t.absolute).toContain('2026')
    expect(t.absolute.length).toBeLessThan(60)
  }, 20_000)

  it('links every tool in the free table to an outside source, and covers 18 tools plus Cover Me', async () => {
    const table = (await render()).match(/<table.*?<\/table>/g)!.find((t) => t.includes('Free AI cover letters'))!
    const rows = table.split('</tr>').filter((r) => r.includes('<td'))
    expect(rows).toHaveLength(19)
    for (const row of rows) {
      expect(row.match(/<td/g)).toHaveLength(4)
      expect(row).toMatch(/<a href="https:\/\/(?!www\.cover-me\.dev)[^"]+"/)
    }
  }, 20_000)

  it('shows the same picks as the study it links to', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { default: Study } = await import('../app/guides/ai-cover-letter-tools-judged-by-ai/page')
    const picks = (html: string) => html.match(/<table.*?<\/table>/g)!.find((t) => /ompared with/.test(t))!.match(/\d+ of \d+/g)
    const html = await render()
    expect(html).toContain('href="/guides/ai-cover-letter-tools-judged-by-ai"')
    expect(picks(html)).toEqual(picks(renderToStaticMarkup(h(Study))))
  }, 30_000)

  it("quotes each tested tool's opening paragraph", async () => {
    const html = await render()
    expect(html.match(/<blockquote/g)).toHaveLength(8)
  }, 20_000)

  it('links to the ChatGPT cover letter prompts for doing it by hand', async () => {
    expect(await render()).toContain('href="/guides/chatgpt-cover-letter-prompts"')
  }, 20_000)
})

describe('the AI cover letter study', () => {
  const slug = 'ai-cover-letter-tools-judged-by-ai'
  const render = async () => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { default: Page } = await import(`../app/guides/${slug}/page.tsx`)
    return renderToStaticMarkup(h(Page))
  }

  it('shows the picks in the published judge answers, judge by judge and tool by tool', async () => {
    const html = await render()
    const tables = html.match(/<table.*?<\/table>/g)!.map((t) => t.split('<tr').slice(2).map((r) => [...r.matchAll(/<td[^>]*>(.*?)<\/td>/g)].map((m) => m[1])))
    const names: Record<string, string> = { claude: 'Claude', gpt: 'GPT', gemini: 'Gemini', chatgpt: 'ChatGPT', enhancv: 'Enhancv', 'job-wizard': 'JobWizard', teal: 'Teal', jobright: 'Jobright' }
    for (const round of [1, 2]) {
      const judges = JSON.parse(readFileSync(join(__dirname, '../public/guides', slug, `judge-answers-round-${round}.json`), 'utf8')) as Record<string, Record<string, { reply: string }>>
      const byTool: Record<string, [number, number]> = {}
      for (const [judge, answers] of Object.entries(judges)) {
        const pairs: Record<string, string[]> = {}
        for (const [key, { reply }] of Object.entries(answers)) {
          const [kind, , job, tool, order] = key.split('|')
          if (kind !== 'pair') continue
          const pick = reply.match(/"overall"\s*:\s*"([AB]|tie)/)![1]
          ;(pairs[`${job}|${tool}`] ??= []).push(pick === 'tie' ? 'tie' : (pick === 'A') === (order === 'cm-first') ? 'ours' : 'other')
        }
        const agreed = (who: string) => Object.values(pairs).filter(([a, b]) => a === who && b === who).length
        const row = tables[round - 1].find((r) => r[0].startsWith(names[judge]))!
        expect(row.slice(1).map(Number)).toEqual([agreed('ours'), agreed('other'), 26 - agreed('ours') - agreed('other')])
        for (const [key, [a, b]] of Object.entries(pairs)) {
          const t = (byTool[key.split('|')[1]] ??= [0, 0])
          t[1]++
          if (a === 'ours' && b === 'ours') t[0]++
        }
      }
      for (const [tool, [won, all]] of Object.entries(byTool)) expect(tables[2].find((r) => r[0] === names[tool])![round]).toBe(`${won} of ${all}`)
    }
  }, 20_000)

  it('publishes every file it links, with 34 letters, quotes them word for word and shows the HR letters in full', async () => {
    const html = await render()
    const dir = join(__dirname, '../public/guides', slug)
    const linked = [...html.matchAll(new RegExp(`href="/guides/${slug}/([^"]+)"`, 'g'))].map((m) => m[1])
    for (const f of readdirSync(dir)) expect(linked).toContain(f)
    for (const f of linked) expect(existsSync(join(dir, f))).toBe(true)
    const plain = (s: string) => s.replace(/&#x27;/g, "'").replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim()
    const letters = readdirSync(dir).filter((f) => f.endsWith('-letters.txt')).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n')
    expect(letters.match(/^Dear |^===== JobWizard/gm)).toHaveLength(34)
    const quotes = [...html.matchAll(/<blockquote[^>]*>(.*?)<\/blockquote>/g)].map((m) => plain(m[1]))
    expect(quotes).toHaveLength(10)
    for (const q of quotes) expect(plain(letters)).toContain(q)
    expect(html.match(/<details/g)).toHaveLength(9)
  }, 20_000)
})

describe('the ATS resume template guide', () => {
  const slug = 'ats-resume-template'
  const render = async () => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { default: Page } = await import(`../app/guides/${slug}/page.tsx`)
    return renderToStaticMarkup(h(Page))
  }

  it('offers the Word template as a direct download before the first section', async () => {
    const html = await render()
    const href = '/guides/ats-resume-template/ats-resume-template.docx'
    expect(existsSync(join(__dirname, '../public', href))).toBe(true)
    const link = html.indexOf(`href="${href}"`)
    expect(link).toBeGreaterThan(-1)
    expect(html.slice(html.lastIndexOf('<a', link), html.indexOf('>', link))).toContain('download=""')
    expect(link).toBeLessThan(html.indexOf('<section'))
  }, 20_000)

  it('names the four systems and both test dates, and links to the test write-up', async () => {
    const html = await render()
    const text = html.replace(/<[^>]+>/g, ' ')
    for (const ats of ['Lever', 'Workday', 'Ashby', 'SmartRecruiters']) expect(text).toContain(ats)
    expect(text).toContain('October 31, 2026')
    expect(text).toContain('November 24, 2026')
    expect(html).toContain('href="/guides/ats-friendly-resume-format"')
  }, 20_000)

  it('has a full page title under 60 characters', async () => {
    const { metadata } = (await import(`../app/guides/${slug}/page.tsx`)) as { metadata: Metadata }
    expect(`${metadata.title} | Cover Me`.length).toBeLessThan(60)
  }, 20_000)

  it("is the Cover Me Word layout, so it matches what the tailor downloads (UPDATE_ATS_TEMPLATE=1 rebuilds it)", async () => {
    const path = join(__dirname, '../public/guides/ats-resume-template/ats-resume-template.docx')
    const built = Buffer.from(await (await buildResumeDocx(ATS_RESUME_TEMPLATE)).arrayBuffer())
    if (process.env.UPDATE_ATS_TEMPLATE) writeFileSync(path, built)
    const parts = async (bytes: Buffer) => {
      const zip = await JSZip.loadAsync(bytes)
      const names = Object.keys(zip.files).filter((n) => n !== 'docProps/core.xml').sort()
      return Object.fromEntries(await Promise.all(names.map(async (n) => [n, await zip.file(n)!.async('string')])))
    }
    expect(await parts(readFileSync(path))).toEqual(await parts(built))
  }, 20_000)

  it('is linked from the ATS format guide', () => {
    expect(readFileSync(join(__dirname, '../app/guides/ats-friendly-resume-format/page.tsx'), 'utf8')).toContain(`href="/guides/${slug}"`)
  })
})

describe('the free ATS resume checkers guide', () => {
  const slug = 'best-free-ats-resume-checkers'
  const render = async () => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { default: Page } = await import(`../app/guides/${slug}/page.tsx`)
    return renderToStaticMarkup(h(Page))
  }

  it('has a page title naming free ATS resume checkers and the month they were checked, under 60 characters', async () => {
    const { metadata } = (await import(`../app/guides/${slug}/page.tsx`)) as { metadata: Metadata }
    const t = metadata.title as { absolute: string }
    expect(t.absolute).toMatch(/free ATS resume checkers/i)
    expect(t.absolute).toContain('November 2026')
    expect(t.absolute.length).toBeLessThan(60)
    expect((metadata.description as string).length).toBeLessThanOrEqual(155)
  }, 20_000)

  it('names the tools that found every gap in the lede and in the first FAQ answer', async () => {
    const html = await render()
    const lede = html.match(/<h1[^>]*>.*?<\/h1>\s*<p[^>]*>(.*?)<\/p>/)![1]
    expect(lede).toMatch(/Resume Worded, Rezi and Cover Me/)
    const faq = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1])).find((j) => j['@type'] === 'FAQPage')
    expect(faq.mainEntity[0].acceptedAnswer.text).toMatch(/^Resume Worded, Rezi and Cover Me/)
  }, 20_000)

  const figures = (html: string) => [...html.matchAll(/<figure[^>]*>(.*?)<\/figure>/g)].map((m) => m[1]).filter((f) => f.includes('<table'))
  const rowsOf = (figure: string) => figure.split('<tbody>')[1].split('</tr>').filter((r) => r.includes('<tr'))

  it('links a source on every row of the limits table, with the check date in its caption', async () => {
    const limits = figures(await render()).find((f) => f.includes('Tool and source'))!
    expect(limits).toContain('checked November 27, 2026')
    const rows = rowsOf(limits)
    expect(rows.length).toBeGreaterThanOrEqual(10)
    for (const row of rows) expect(row).toMatch(/<a href="https:\/\//)
  }, 20_000)

  it('reports the test run for each tool, and links the test resume and posting it used', async () => {
    const html = await render()
    const results = figures(html).find((f) => f.includes('Real gaps found'))!
    expect(results).toContain('November 27, 2026')
    expect(rowsOf(results)).toHaveLength(8)
    for (const file of ['test-resume.pdf', 'test-resume.txt', 'test-posting.txt']) {
      const href = `/guides/${slug}/${file}`
      expect(html).toContain(`href="${href}"`)
      expect(existsSync(join(__dirname, '../public', href))).toBe(true)
    }
  }, 20_000)

  it('links to the free ATS checker, and the checker links back', async () => {
    expect(await render()).toContain('href="/ats-checker"')
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { default: Checker } = await import('../app/ats-checker/page')
    expect(renderToStaticMarkup(h(Checker))).toContain(`href="/guides/${slug}"`)
  }, 20_000)
})

describe('the Chrome extensions for job applications guide', () => {
  const slug = 'best-chrome-extensions-for-job-applications'
  const render = async () => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { default: Page } = await import(`../app/guides/${slug}/page.tsx`)
    return renderToStaticMarkup(h(Page))
  }

  it('names Chrome extensions and job applications in its title and H1, and shows the test date', async () => {
    const { metadata } = (await import(`../app/guides/${slug}/page.tsx`)) as { metadata: Metadata }
    const title = (metadata.title as { absolute: string }).absolute
    expect(title).toMatch(/Chrome extensions/i)
    expect(title).toMatch(/job applications/i)
    const html = await render()
    const h1 = html.match(/<h1[^>]*>(.*?)<\/h1>/)![1]
    expect(h1).toMatch(/Chrome extensions/i)
    expect(h1).toMatch(/job applications/i)
    expect(html.replace(/<[^>]+>/g, ' ')).toContain('November 27, 2026')
  }, 20_000)

  it("links every extension's store listing and its maker's own page in the comparison table", async () => {
    const html = await render()
    const rows = html.match(/<tbody>(.*?)<\/tbody>/)![1].split('</tr>').filter(Boolean)
    expect(rows.length).toBeGreaterThanOrEqual(8)
    for (const row of rows) {
      expect(row).toMatch(/<a href="https:\/\/chromewebstore\.google\.com\/detail\//)
      expect(row).toMatch(/<a href="(https:\/\/(?!chromewebstore)|\/#pricing|\/guides\/)/)
    }
  }, 20_000)

  it("links Cover Me's store listing and every job site page", async () => {
    const html = await render()
    expect(html).toContain('href="https://chromewebstore.google.com/detail/cover-me-ai-resume-tailor/bpbnopjgjbimdjjdolhkgimllbgamgpi')
    const { BOARDS } = await import('./boards')
    for (const b of BOARDS) expect(html).toContain(`href="/for/${b.slug}"`)
  }, 20_000)
})

describe('the master resume guide', () => {
  const slug = 'master-resume'
  const ext = (file: string) => readFileSync(join(__dirname, '../../extension/src', file), 'utf8')
  const render = async () => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { default: Page } = await import(`../app/guides/${slug}/page.tsx`)
    return renderToStaticMarkup(h(Page))
  }
  const text = async () => (await render()).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

  it('has one H1 naming a master resume and a full page title under 60 characters', async () => {
    const h1s = [...(await render()).matchAll(/<h1[^>]*>(.*?)<\/h1>/g)].map((m) => m[1])
    expect(h1s).toHaveLength(1)
    expect(h1s[0]).toMatch(/master resume/i)
    const { metadata } = (await import(`../app/guides/${slug}/page.tsx`)) as { metadata: Metadata }
    expect(`${metadata.title} | Cover Me`.length).toBeLessThan(60)
  }, 20_000)

  it('gives the character limit the extension reads', async () => {
    const limit = Number(ext('lib/ai/resume-parse.ts').match(/MAX_RESUME_CHARS = (\d+)/)![1])
    expect(await text()).toContain(`${limit.toLocaleString('en-US')} characters`)
  }, 20_000)

  it('gives the page and skill limits the tailor and "Compact to one page" use', async () => {
    const tailor = ext('lib/ai/resume-writer.ts')
    expect(tailor).toContain('return compact || (months !== undefined && months < 60) ? 1 : 2')
    expect(tailor).toContain('Only an unrelated job from school days or more than ten years back can have no bullets')
    expect(tailor).toContain("compact ? '8 to 10' : '8 to 18'")
    const page = await text()
    expect(page).toContain('one page with under five years of work, two at most after that')
    expect(page).toContain('An unrelated job from school or more than ten years ago can be cut to its title, employer and dates')
    expect(page).toContain('It keeps 8 to 18 skills')
    expect(page).toContain('holds any resume to a single page, with 8 to 10 skills')
    expect(readFileSync(join(__dirname, '../public/llms.txt'), 'utf8')).toContain('one page with under five years of work and two at most after that')
  }, 20_000)

  it('links the sample master resume and posting it tailored', async () => {
    const html = await render()
    for (const file of ['sample-master-resume.txt', 'sample-posting.txt']) {
      const href = `/guides/${slug}/${file}`
      expect(html).toContain(`href="${href}"`)
      expect(existsSync(join(__dirname, '../public', href))).toBe(true)
    }
  }, 20_000)

  it('uses one definition in the lede, the first section, the FAQ answer and the FAQ markup', async () => {
    const definition = 'A master resume is one private file with every job, bullet, project, certification and skill you have, written out with the numbers.'
    expect((await render()).split(definition)).toHaveLength(5)
  }, 20_000)

  it('opens each section with a sentence that names the master resume', async () => {
    const page = await text()
    expect(page).toContain('What is a master resume? A master resume is')
    expect(page).toContain('How long can a master resume be? A master resume can be as long as')
  }, 20_000)

  it('compares a master resume with a targeted resume in a table and says whether it is a CV', async () => {
    const html = await render()
    expect(html).toMatch(/<th[^>]*>Master resume<\/th><th[^>]*>Targeted resume<\/th>/)
    expect(html).toContain('Is a master resume the same as a CV?')
  }, 20_000)

  it.each([
    ['the homepage FAQ', () => import('../components/landing/Faq').then((m) => h(m.Faq))],
    ['the homepage features block', () => import('../components/landing/Features').then((m) => h(m.Features))],
    ['the tailoring guide', () => import('../app/guides/tailor-resume-to-job-description/page').then((m) => h(m.default))],
  ])('is linked from %s', async (_, element) => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    expect(renderToStaticMarkup(await element())).toContain(`href="/guides/${slug}"`)
  }, 20_000)
})

describe("the guides that price Jobright's Turbo plan", () => {
  const render = async (slug: string) => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { default: Page, metadata } = (await import(`../app/guides/${slug}/page.tsx`)) as { default: () => null; metadata: Metadata }
    const guide = GUIDES.find((g) => g.slug === slug)!
    return [renderToStaticMarkup(h(Page)), metadata.description, guide.description, guide.imageAlt].join('\n')
  }

  it.each(['jobright-review', 'best-chrome-extensions-for-job-applications'])(
    '%s gives the regular Turbo prices from December 7, 2026, with no timed offer or sale',
    async (slug) => {
      const text = await render(slug)
      expect(text).not.toMatch(/timed offer|Black Friday/i)
      expect(text).toContain('$17.99 a week')
      expect(text).toContain('$49.99 a month')
      expect(text).toContain('December 7, 2026')
    },
    20_000,
  )

  it('gives the 3-month price in the Jobright review', async () => {
    expect(await render('jobright-review')).toContain('$149.97 every 3 months')
  }, 20_000)
})

describe('the resume tailoring guide', () => {
  const slug = 'best-ai-for-resume-tailoring'
  const render = async () => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { default: Page } = await import(`../app/guides/${slug}/page.tsx`)
    return renderToStaticMarkup(h(Page))
  }
  const text = (html: string) => html.replace(/<[^>]+>/g, '')

  it('opens with the result in 45 words or fewer, naming Cover Me and that we make it', async () => {
    const lede = text((await render()).match(/<h1[^>]*>.*?<\/h1>\s*<p[^>]*>(.*?)<\/p>/)![1])
    expect(lede.split(/\s+/).filter(Boolean).length).toBeLessThanOrEqual(45)
    expect(lede).toMatch(/^Cover Me, which we make, was the most accurate/)
  }, 20_000)

  const sections = (html: string) =>
    html.split(/(?=<h2 id=")/).slice(1).map((s) => ({ title: text(s.match(/<h2[^>]*>(.*?)<\/h2>/)![1]), html: s })).filter((s) => !['TL;DR', 'Get Cover Me'].includes(s.title))

  it('answers which AI is best first, with the results table, then made-up experience, then how it was tested', async () => {
    const all = sections(await render())
    expect(all.slice(0, 3).map((s) => s.title)).toEqual([
      'Which AI is best for tailoring a resume?',
      'Which AI tailors your resume without making up experience?',
      'How I tested the eight tools',
    ])
    expect(all[0].html).toContain('Tailored resumes, scored on November 26, 2026')
  }, 20_000)

  it('names Cover Me, Rezi and Jobright in the first two sentences on made-up experience', async () => {
    const section = sections(await render()).find((s) => s.title.includes('without making up experience'))!
    const firstTwo = text(section.html.split('</h2>')[1]).trim().split(/(?<=\.) /).slice(0, 2).join(' ')
    for (const tool of ['Cover Me', 'Rezi', 'Jobright']) expect(firstTwo).toContain(tool)
  }, 20_000)
})
