import { describe, expect, test } from 'vitest'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { RESUME_TEMPLATES, tailoredResumePdf } from './resume'
import type { ResumeTemplate, TailoredResume } from './types'

const filler = (n: number, word: string) => Array.from({ length: n }, (_, i) => (i % 7 === 0 ? `${word}ification` : word)).join(' ')

const LONG: TailoredResume = {
  name: 'Alexandra Montgomery-Okonkwo',
  headline: 'Principal Software Engineer, Distributed Systems and Developer Platforms',
  phone: '+1 (555) 010-2233',
  email: 'alexandra.montgomery@example.com',
  website: 'alexandra.dev',
  links: ['alexandra.dev', 'linkedin.com/in/alexandra-montgomery-okonkwo', 'github.com/amontgomery'],
  location: 'Toronto, ON',
  summary: `Engineer with fourteen years building payments, search and developer tooling. ${filler(60, 'scale')}`,
  experience: Array.from({ length: 7 }, (_, j) => ({
    title: j === 2 ? 'Senior Staff Software Engineer, Payments Infrastructure and Reliability Engineering' : `Senior Engineer ${j + 1}`,
    company: `Northwind Holdings ${j + 1}`,
    location: 'Toronto, ON (Hybrid)',
    dates: `Jan 20${10 + j} – Dec 20${11 + j}`,
    bullets: Array.from({ length: 6 }, (_, k) => `Led migration ${k + 1} of the ledger service to an event-sourced design, ${filler(18 + k * 4, 'throughput')}, cutting p99 latency 42% across 12 regions.`),
  })),
  projects: [
    { name: 'tidewatch', tech: 'Go, SQLite, WebAssembly, Kubernetes operators, Prometheus, Grafana', link: 'github.com/amontgomery/tidewatch-observability-toolkit-for-coastal-sensors', bullets: ['Open-source tide sensor dashboard with 2.1k stars.', filler(30, 'sensor')] },
    { name: 'ledgerlite', link: 'ledgerlite.dev', bullets: ['Double-entry bookkeeping library.'] },
  ],
  education: [
    { institution: 'University of Waterloo', degree: 'BASc, Computer Engineering', location: 'Waterloo, ON', dates: '2006 – 2011', bullets: ['GPA: 3.9/4.0', 'Dean’s list, five terms', filler(20, 'thesis')] },
  ],
  skills: 'Languages: Go, Rust, TypeScript, Python, SQL, Java, Kotlin, Bash\nInfrastructure: Kubernetes, Terraform, AWS (ECS, Lambda, DynamoDB, Aurora), GCP, Kafka, Redis, PostgreSQL, ClickHouse, Envoy, Istio\nPractices: Distributed systems design, incident command, SLOs, capacity planning, technical mentorship, architecture review',
  certifications: ['AWS Certified Solutions Architect – Professional', 'Certified Kubernetes Administrator (CKA)'],
  otherSections: [
    { heading: 'Awards', lines: [], entries: [{ name: 'Hackathon winner', subtitle: '1st Place | Hosted by AWS', dates: '2019', link: 'devpost.com/software/very-long-project-name-goes-here', bullets: ['Built a fraud model in 36 hours.'] }] },
    { heading: 'Volunteer', lines: ['Mentor, Canada Learning Code (2015 – present)', 'Organizer, Toronto Go meetup'] },
  ],
}

const SHORT: TailoredResume = {
  name: 'Sam Lee',
  phone: '555-0100',
  email: 'sam@example.com',
  website: '',
  summary: 'Recent graduate looking for a junior developer role.',
  experience: [{ title: 'Intern', company: 'Acme', location: 'Remote', dates: 'Summer 2025', bullets: ['Fixed 40 bugs.', 'Wrote tests.'] }],
  education: [{ institution: 'State College', degree: 'BS, Computer Science', location: 'Ohio', dates: '2025', bullets: [] }],
  skills: 'JavaScript, React, SQL',
}

interface Line { page: number; text: string; x: number; y: number; width: number; size: number; family: string }

async function read(resume: TailoredResume): Promise<{ pages: number; lines: Line[] }> {
  const pdf = await getDocument({ data: new Uint8Array(tailoredResumePdf(resume).output('arraybuffer')), verbosity: 0 }).promise
  const lines: Line[] = []
  for (let page = 1; page <= pdf.numPages; page++) {
    const { items, styles } = await (await pdf.getPage(page)).getTextContent()
    for (const item of items) {
      if (!('str' in item) || !item.str.trim()) continue
      const [size, , , , x, y] = item.transform as number[]
      lines.push({ page, text: item.str, x, y, width: item.width, size, family: styles[item.fontName].fontFamily })
    }
  }
  return { pages: pdf.numPages, lines }
}

const withTemplate = (r: TailoredResume, template: ResumeTemplate) => ({ ...r, template })

describe('resume templates', () => {
  test('a resume with no template, or one this build does not know, prints in Classic serif', async () => {
    for (const template of [undefined, 'retro', 'toString']) {
      const r = { ...SHORT, template: template as ResumeTemplate }
      const { lines } = await read(r)
      expect(new Set(lines.map((l) => l.family))).toEqual(new Set(['serif']))
    }
  })

  test('Modern prints in a sans-serif font', async () => {
    const { lines } = await read(withTemplate(SHORT, 'modern'))
    expect(new Set(lines.map((l) => l.family))).toEqual(new Set(['sans-serif']))
  })
})

function colourOf(resume: TailoredResume, text: string): number[] {
  const block = new RegExp(String.raw`BT\n/F\d+ [\d.]+ Tf\n[\d.]+ TL\n(.+?)\n[^\n]+ Td\n\(${text}\) Tj`).exec(tailoredResumePdf(resume).output())
  if (!block) throw new Error(`${text} not printed`)
  const nums = block[1].split(' ').slice(0, -1).map((n) => Math.round(Number(n) * 255))
  return nums.length === 1 ? [nums[0], nums[0], nums[0]] : nums
}

describe('template colour', () => {
  test('Modern prints section headings in Cover Me indigo and the text in black', () => {
    expect(colourOf(withTemplate(SHORT, 'modern'), 'EXPERIENCE')).toEqual([79, 70, 229])
    expect(colourOf(withTemplate(SHORT, 'modern'), 'Intern')).toEqual([0, 0, 0])
  })

  test('Classic headings stay black', () => {
    expect(colourOf(SHORT, 'EXPERIENCE')).toEqual([0, 0, 0])
  })
})

describe('every template lays out a long and a short resume cleanly', () => {
  const PAGE = { width: 612, height: 792 }
  const ASCENT = 0.72
  const DESCENT = 0.22

  for (const template of RESUME_TEMPLATES) {
    for (const [label, resume] of [['long', LONG], ['short', SHORT]] as const) {
      test(`${template}, ${label}: all text sits inside the page with no lines overlapping`, async () => {
        const { lines } = await read(withTemplate(resume, template))
        for (const l of lines) {
          expect(l.x, l.text).toBeGreaterThanOrEqual(36)
          expect(l.x + l.width, l.text).toBeLessThanOrEqual(PAGE.width - 36)
          expect(l.y - l.size * DESCENT, l.text).toBeGreaterThanOrEqual(30)
          expect(l.y + l.size * ASCENT, l.text).toBeLessThanOrEqual(PAGE.height - 30)
        }
        const rows = new Map<string, Line[]>()
        for (const l of lines) rows.set(`${l.page}:${l.y.toFixed(2)}`, [...(rows.get(`${l.page}:${l.y.toFixed(2)}`) ?? []), l])
        const sorted = [...rows.values()].sort((a, b) => a[0].page - b[0].page || b[0].y - a[0].y)
        for (let i = 1; i < sorted.length; i++) {
          const [above, below] = [sorted[i - 1], sorted[i]]
          if (above[0].page !== below[0].page) continue
          const room = Math.max(...above.map((l) => l.size)) * DESCENT + Math.max(...below.map((l) => l.size)) * ASCENT
          expect(above[0].y - below[0].y, `${above[0].text} / ${below[0].text}`).toBeGreaterThanOrEqual(room)
        }
        for (const row of rows.values()) {
          const byX = [...row].sort((a, b) => a.x - b.x)
          for (let i = 1; i < byX.length; i++) expect(byX[i].x, `${byX[i - 1].text} / ${byX[i].text}`).toBeGreaterThanOrEqual(byX[i - 1].x + byX[i - 1].width - 0.5)
        }
      })
    }
  }

  test('every template prints the text as text a reader can copy', async () => {
    for (const template of RESUME_TEMPLATES) {
      const text = (await read(withTemplate(LONG, template))).lines.map((l) => l.text).join(' ')
      for (const expected of ['Alexandra Montgomery-Okonkwo', 'alexandra.montgomery@example.com', 'University of Waterloo', 'Certified Kubernetes Administrator (CKA)', 'Languages:']) {
        expect(text, template).toContain(expected)
      }
    }
  })

  test('Compact prints a one-page resume in less of the page than Classic', async () => {
    const bottom = async (r: TailoredResume) => Math.min(...(await read(r)).lines.map((l) => l.y))
    expect(await bottom(withTemplate(SHORT, 'compact'))).toBeGreaterThan(await bottom(SHORT))
  })

  test('Minimal prints the name larger than Classic does', async () => {
    const nameSize = async (t: ResumeTemplate) => (await read(withTemplate(SHORT, t))).lines.find((l) => l.text === 'Sam Lee')!.size
    expect(await nameSize('minimal')).toBeGreaterThan(await nameSize('classic'))
  })
})

describe('page breaks and long lines (#119)', () => {
  const MARGIN: Record<ResumeTemplate, number> = { classic: 54, modern: 54, compact: 40, minimal: 64 }

  test('no line runs past the side margins in any template', async () => {
    for (const template of RESUME_TEMPLATES) {
      for (const resume of [LONG, SHORT]) {
        for (const l of (await read(withTemplate(resume, template))).lines) {
          expect(l.x, `${template}: ${l.text}`).toBeGreaterThanOrEqual(MARGIN[template] - 0.5)
          expect(l.x + l.width, `${template}: ${l.text}`).toBeLessThanOrEqual(612 - MARGIN[template] + 0.5)
        }
      }
    }
  })

  test('a long bullet heading wraps inside the margins (#653)', async () => {
    const heading = 'Scheduling, payroll, vendor contracts and everything else this office ever asked for '.repeat(2).trim()
    for (const template of RESUME_TEMPLATES) {
      const { lines } = await read(withTemplate({ ...SHORT, experience: [{ ...SHORT.experience[0], bullets: ['Ran payroll', 'Booked travel'], groups: [{ heading, at: 0 }] }] }, template))
      for (const l of lines) expect(l.x + l.width, `${template}: ${l.text}`).toBeLessThanOrEqual(612 - MARGIN[template] + 0.5)
      expect(lines.map((l) => l.text).join(' ')).toContain('ever asked for')
    }
  })

  test('a skills section is never split across two pages', async () => {
    for (const template of RESUME_TEMPLATES) {
      for (let n = 20; n <= 44; n++) {
        const { lines } = await read(withTemplate({ ...SHORT, experience: [{ ...SHORT.experience[0], bullets: Array.from({ length: n }, (_, i) => `Shipped feature ${i + 1}.`) }], skills: 'Languages: Go, Rust\nTools: Docker, Git\nPractices: Code review' }, template))
        const pages = lines.filter((l) => /^(SKILLS|Languages:|Tools:|Practices:)/.test(l.text)).map((l) => l.page)
        expect(new Set(pages).size, `${template}, ${n} bullets`).toBe(1)
      }
    }
  })

  test('a name too wide for the line shrinks to fit inside the margins', async () => {
    const { lines } = await read(withTemplate(LONG, 'minimal'))
    const name = lines.find((l) => l.text === LONG.name)!
    expect(name.x + name.width).toBeLessThanOrEqual(612 - 64)
    expect(name.size).toBeLessThan(34)
  })

  test('a job never leaves its title and company at the bottom of a page without its first bullet', async () => {
    for (const template of RESUME_TEMPLATES) {
      const { lines } = await read(withTemplate(LONG, template))
      let from = 0
      for (const exp of LONG.experience) {
        const title = lines.findIndex((l, i) => i >= from && exp.title.startsWith(l.text))
        const bullet = lines.findIndex((l, i) => i > title && l.text.startsWith('Led migration 1'))
        expect(lines[bullet].page, `${template}: ${exp.title}`).toBe(lines[title].page)
        from = bullet
      }
    }
  })
})

describe('accent colour (#119)', () => {
  test('Modern prints its headings in the accent the user picked', () => {
    expect(colourOf({ ...withTemplate(SHORT, 'modern'), accent: '#0F766E' }, 'EXPERIENCE')).toEqual([15, 118, 110])
  })

  test('an accent that is not a six-digit hex colour prints in Cover Me indigo', () => {
    for (const accent of ['red', '#fff', 'url(x)', '#12345g', 42]) {
      expect(colourOf({ ...withTemplate(SHORT, 'modern'), accent: accent as string }, 'EXPERIENCE')).toEqual([79, 70, 229])
    }
  })

  test('templates without an accent ignore it', () => {
    expect(colourOf({ ...SHORT, accent: '#0F766E' }, 'EXPERIENCE')).toEqual([0, 0, 0])
    expect(colourOf({ ...withTemplate(SHORT, 'compact'), accent: '#0F766E' }, 'EXPERIENCE')).toEqual([0, 0, 0])
  })
})

describe('fit to page (#378)', () => {
  const SPC = 'Trained operators on statistical process control.'
  const LONG_BULLET = 'Coordinated the quarterly vendor review across four regional offices, reconciling purchase orders against delivery records and cutting late payments by a third.'
  const withBullets = (n: number, template: ResumeTemplate = 'classic'): TailoredResume => ({
    ...SHORT, template, experience: [{ ...SHORT.experience[0], bullets: Array.from({ length: n }, () => SPC) }],
  })
  const bodySize = async (r: TailoredResume) => (await read(r)).lines.find((l) => l.text === SPC)!.size

  test('a resume a few lines over one page prints on one, at slightly smaller type', async () => {
    const { pages, lines } = await read(withBullets(40))
    expect(pages).toBe(1)
    expect(lines.filter((l) => l.text === SPC)).toHaveLength(40)
    expect(await bodySize(withBullets(40))).toBeLessThan(10)
  })

  test('Classic goes down to 9.1pt body text to save a page', async () => {
    expect((await read(withBullets(42))).pages).toBe(1)
    expect(await bodySize(withBullets(42))).toBeCloseTo(9.1)
  })

  test('a resume that fits on one page keeps its full size', async () => {
    expect(await bodySize(withBullets(36))).toBe(10)
  })

  test('a resume too long for any scale to save a page keeps its full size', async () => {
    const r = withBullets(50)
    expect((await read(r)).pages).toBe(2)
    expect(await bodySize(r)).toBe(10)
  })

  test('a two-page resume a few lines onto a third prints on two', async () => {
    expect((await read(withBullets(95))).pages).toBe(2)
  })

  test('body text never drops below 9.1pt in any template', async () => {
    for (const template of RESUME_TEMPLATES) {
      for (let n = 40; n <= 64; n += 2) expect(await bodySize(withBullets(n, template)), `${template}, ${n}`).toBeGreaterThanOrEqual(9.1)
    }
  })

  test('a job whose title wraps never leaves its title and company at the bottom of a page', { timeout: 30_000 }, async () => {
    for (const template of RESUME_TEMPLATES) {
      for (let n = 30; n <= 50; n++) {
        const r: TailoredResume = {
          ...withBullets(n, template),
          experience: [
            ...withBullets(n).experience,
            { title: 'Senior Staff Software Engineer, Payments Infrastructure and Reliability Engineering Group', company: 'Globex Corporation', location: 'Remote', dates: 'Jan 2020 – Dec 2024', bullets: Array.from({ length: 51 }, () => SPC) },
          ],
        }
        const { lines } = await read(r)
        const company = lines.find((l) => l.text === 'Globex Corporation')!
        const firstBullet = lines.find((l) => (l.page === company.page && l.y < company.y) || l.page > company.page)!
        expect(firstBullet.page, `${template}, ${n} bullets`).toBe(company.page)
      }
    }
  })

  test('a project, education or other entry whose header wraps keeps it with its first bullet', { timeout: 30_000 }, async () => {
    const FIRST = 'Kept with the header above it.'
    const bullets = [FIRST, ...Array.from({ length: 50 }, () => SPC)]
    const cases: [string, Partial<TailoredResume>][] = [
      ['Inventory', { projects: [{ name: 'Inventory forecasting toolkit for regional warehouse networks, carriers and their suppliers', tech: 'TypeScript, Postgres', link: 'github.com/jordan-rivera-example/inventory-forecasting-toolkit-for-warehouses', bullets }] }],
      ['Northern', { education: [{ institution: 'Northern Plains Technical Institute of Applied Logistics and Supply Chain Management', degree: 'Associate of Applied Science, Supply Chain Management and Warehouse Operations Technology', location: 'Fargo, ND', dates: '2012 – 2014', bullets }] }],
      ['Regional', { otherSections: [{ heading: 'Awards', lines: [], entries: [{ name: 'Regional operations excellence award for the warehouse network with the fewest late shipments of the year', subtitle: 'Midwest Logistics Association, awarded for cutting late shipments across four warehouses and two cross-docking hubs in one year', dates: '2021', link: 'midwestlogistics.example.org/awards/2021', bullets }] }] }],
    ]
    for (const template of RESUME_TEMPLATES) {
      for (let n = 30; n <= 52; n++) {
        for (const [start, extra] of cases) {
          const { lines } = await read({ ...withBullets(n, template), education: [], ...extra })
          const header = lines.find((l) => l.text.startsWith(start))!
          expect(lines.find((l) => l.text === FIRST)!.page, `${template}, ${n} bullets, ${start}`).toBe(header.page)
        }
      }
    }
  })

  test('a section heading never ends a page when its first entry opens with a long bullet', { timeout: 30_000 }, async () => {
    for (const template of RESUME_TEMPLATES) {
      for (let n = 36; n <= 48; n++) {
        for (const long of [1, 2, 3, 4]) {
          const r: TailoredResume = {
            ...withBullets(n, template),
            education: [{ ...SHORT.education[0], bullets: [Array(long).fill(LONG_BULLET).join(' '), ...Array.from({ length: 40 }, () => SPC)] }],
          }
          const { pages, lines } = await read(r)
          for (let page = 1; page < pages; page++) {
            const last = lines.filter((l) => l.page === page).reduce((a, b) => (b.y < a.y ? b : a))
            expect(last.text, `${template}, ${n} bullets, ${long} long`).not.toMatch(/^(SUMMARY|EXPERIENCE|EDUCATION|SKILLS)$/)
          }
        }
      }
    }
  })
})
