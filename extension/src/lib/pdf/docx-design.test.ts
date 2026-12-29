import JSZip from 'jszip'
import { describe, expect, test } from 'vitest'
import { designUsable, tailorDesign } from './docx-design'
import type { TailoredResume } from './types'
import { withOlderFields } from '../../../../backend/supabase/functions/_shared/resume-fields'

// Made-up .docx fixtures: just enough of a Word package around a body (#131).
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
async function docx(body: string): Promise<Uint8Array> {
  const zip = new JSZip()
  zip.file('[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
  zip.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${W}><w:body>${body}<w:sectPr/></w:body></w:document>`)
  return zip.generateAsync({ type: 'uint8array' })
}
const p = (text: string, style = 'ListBullet') =>
  `<w:p><w:pPr><w:pStyle w:val="${style}"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Garamond"/></w:rPr><w:t xml:space="preserve">${text}</w:t></w:r></w:p>`
const heading = (text: string) => p(text, 'Heading1')

async function bodyOf(bytes: Uint8Array): Promise<string> {
  return (await JSZip.loadAsync(bytes)).file('word/document.xml')!.async('string')
}
async function paragraphs(bytes: Uint8Array): Promise<string[]> {
  const xml = await bodyOf(bytes)
  return [...xml.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)].map((m) => [...m[0].matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((t) => t[1]).join(''))
}

const parsed = (bullets: string[][], extra: Partial<TailoredResume> = {}): TailoredResume => ({
  name: 'Ada Example', email: 'ada@example.com', phone: '', website: '',
  experience: bullets.map((b, i) => ({ title: `Role ${i}`, company: `Co ${i}`, location: '', dates: '2020', bullets: b })),
  education: [],
  ...extra,
})

const PLAIN = [
  heading('Experience'),
  p('Built the billing service in Go'),
  p('Cut page load time from 3s to 1s'),
  p('Mentored two junior engineers'),
].join('')

describe('tailorDesign', () => {
  test('plain bullets: every bullet matches and takes the tailored text, formatting kept', async () => {
    const file = await docx(PLAIN)
    const original = parsed([['Built the billing service in Go', 'Cut page load time from 3s to 1s', 'Mentored two junior engineers']])
    const tailored = parsed([['Shipped a Go billing service', 'Reduced page load from 3s to 1s', 'Mentored two junior engineers through code reviews']])

    const { check, bytes } = await tailorDesign(file, original, tailored)

    expect(check).toMatchObject({ matched: 3, total: 3, unmatched: [] })
    expect(designUsable(check)).toBe(true)
    expect(await paragraphs(bytes!)).toEqual([
      'Experience',
      'Shipped a Go billing service',
      'Reduced page load from 3s to 1s',
      'Mentored two junior engineers through code reviews',
    ])
    expect(await bodyOf(bytes!)).toContain('<w:rFonts w:ascii="Garamond"/>')
  })

  test('a bold lead-in matches on the whole text, and the rewrite goes plain into the longest run', async () => {
    const bold = '<w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Billing:</w:t></w:r><w:r><w:t xml:space="preserve"> built the service in Go &amp; Postgres</w:t></w:r></w:p>'
    const file = await docx(heading('Experience') + bold)
    const { check, bytes } = await tailorDesign(file,
      parsed([['Billing: built the service in Go & Postgres']]),
      parsed([['Shipped a Go & Postgres billing service']]))

    expect(check.matched).toBe(1)
    expect(await paragraphs(bytes!)).toEqual(['Experience', 'Shipped a Go &amp; Postgres billing service'])
  })

  test('a soft line break inside a bullet reads as a space', async () => {
    const wrapped = '<w:p><w:r><w:t>Cut page load time</w:t><w:br/><w:t>from 3s to 1s</w:t></w:r></w:p>'
    const { check, bytes } = await tailorDesign(await docx(wrapped),
      parsed([['Cut page load time from 3s to 1s']]),
      parsed([['Reduced page load from 3s to 1s']]))

    expect(check.matched).toBe(1)
    expect(await paragraphs(bytes!)).toEqual(['Reduced page load from 3s to 1s'])
    expect(await bodyOf(bytes!)).not.toContain('<w:br/>')
  })

  test('a typed glyph in its own run stays in front of the tab', async () => {
    const glyphRun = '<w:p><w:r><w:t>•</w:t><w:tab/></w:r><w:r><w:t>Built the billing service in Go</w:t></w:r></w:p>'
    const { bytes } = await tailorDesign(await docx(glyphRun), parsed([['Built the billing service in Go']]), parsed([['Shipped a Go billing service']]))
    expect(await bodyOf(bytes!)).toContain('<w:t>•</w:t><w:tab/></w:r><w:r><w:t xml:space="preserve">Shipped a Go billing service</w:t>')
  })

  test('bullets in a two-column table are tailored, with the layout warning', async () => {
    const cell = (inner: string) => `<w:tc><w:tcPr/>${inner}</w:tc>`
    const table = `<w:tbl><w:tr>${cell(p('Ada Example') + p('Skills'))}${cell(p('Built the billing service in Go') + p('Mentored two junior engineers'))}</w:tr></w:tbl>`
    const { check, bytes } = await tailorDesign(await docx(table),
      parsed([['Built the billing service in Go', 'Mentored two junior engineers']]),
      parsed([['Shipped a Go billing service', 'Mentored two engineers']]))

    expect(check).toMatchObject({ matched: 2, total: 2, layoutWarning: 'columns' })
    expect(await paragraphs(bytes!)).toEqual(['Ada Example', 'Skills', 'Shipped a Go billing service', 'Mentored two engineers'])
  })

  test('a file checked against a parse from before the link fix (#238) still takes a resume tailored from the new parse', async () => {
    const file = await docx(PLAIN + heading('Projects') + p('OpenShelf (github.com/ada/openshelf)', 'Normal') + p('Built a self-hosted reading list'))
    const roles = [['Built the billing service in Go', 'Cut page load time from 3s to 1s', 'Mentored two junior engineers']]
    const old = parsed(roles, { links: ['github.com/ada/openshelf'], website: 'github.com/ada/openshelf', projects: [{ name: 'OpenShelf', bullets: ['Built a self-hosted reading list'] }] })
    const tailored = parsed([['Shipped a Go billing service', 'Reduced page load from 3s to 1s', 'Mentored two engineers']], {
      projects: [{ name: 'OpenShelf (github.com/ada/openshelf)', bullets: ['Built a self-hosted reading list app'] }],
    })

    const { check, bytes } = await tailorDesign(file, old, tailored)

    expect(check).toMatchObject({ matched: 4, total: 4 })
    expect(await paragraphs(bytes!)).toEqual([
      'Experience', 'Shipped a Go billing service', 'Reduced page load from 3s to 1s', 'Mentored two engineers',
      'Projects', 'OpenShelf (github.com/ada/openshelf)', 'Built a self-hosted reading list app',
    ])
  })

  test('bullets in text boxes are counted apart, and the file is left alone below 80%', async () => {
    const box = (inner: string) => `<w:p><w:r><w:drawing><wps:txbx><w:txbxContent>${inner}</w:txbxContent></wps:txbx></w:drawing></w:r></w:p>`
    const file = await docx(heading('Experience') + box(p('Built the billing service in Go') + p('Mentored two junior engineers')) + p('Cut page load time from 3s to 1s'))
    const bullets = [['Built the billing service in Go', 'Mentored two junior engineers', 'Cut page load time from 3s to 1s']]

    const { check, bytes } = await tailorDesign(file, parsed(bullets), parsed(bullets))

    expect(check).toMatchObject({ matched: 1, total: 3, textBoxBullets: 2, layoutWarning: 'textbox' })
    expect(check.unmatched).toEqual(['Built the billing service in Go', 'Mentored two junior engineers'])
    expect(designUsable(check)).toBe(false)
    expect(bytes).toBeUndefined()
  })

  test('a bullet the tailor dropped deletes its paragraph', async () => {
    const bullets = ['Built the billing service in Go', 'Cut page load time from 3s to 1s', 'Mentored two junior engineers']
    const { bytes } = await tailorDesign(await docx(PLAIN), parsed([bullets]), parsed([['Mentored two engineers', 'Shipped a Go billing service']]))

    expect(await paragraphs(bytes!)).toEqual(['Experience', 'Mentored two engineers', 'Shipped a Go billing service'])
  })

  const SUMMARY = 'Backend engineer who builds billing systems and payment services for small teams, with a focus on reliability.'
  const SKILLS = 'Go, Postgres, Kubernetes'

  test('the summary under its heading and a one-paragraph skills line are rewritten', async () => {
    const file = await docx(heading('Profile') + p(SUMMARY, 'Normal') + PLAIN + heading('Skills') + p(`Technical: ${SKILLS}`, 'Normal'))
    const bullets = [['Built the billing service in Go', 'Cut page load time from 3s to 1s', 'Mentored two junior engineers']]

    const { check, bytes } = await tailorDesign(file, parsed(bullets, { skills: SKILLS }),
      parsed(bullets, { skills: 'Postgres, Go', summary: 'Billing engineer for payment systems.' }))

    expect(check).toMatchObject({ summary: true, skills: 'reordered' })
    const out = await paragraphs(bytes!)
    expect(out[1]).toBe('Billing engineer for payment systems.')
    expect(out[out.length - 1]).toBe('Technical: Postgres, Go')
  })

  test('a skills label in its own run keeps its formatting', async () => {
    const line = `<w:p><w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">Skills: </w:t></w:r><w:r><w:t>${SKILLS}</w:t></w:r></w:p>`
    const bullets = [['Built the billing service in Go']]
    const { bytes } = await tailorDesign(await docx(p('Built the billing service in Go') + line), parsed(bullets, { skills: SKILLS }), parsed(bullets, { skills: 'Postgres, Go' }))
    expect(await bodyOf(bytes!)).toContain('<w:b/></w:rPr><w:t xml:space="preserve">Skills: </w:t>')
    expect((await paragraphs(bytes!)).slice(-1)[0]).toBe('Skills: Postgres, Go')
  })

  test('a label run without its space keeps the label, and the space', async () => {
    const line = `<w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Skills:</w:t></w:r><w:r><w:t xml:space="preserve"> ${SKILLS}</w:t></w:r></w:p>`
    const bullets = [['Built the billing service in Go']]
    const { bytes } = await tailorDesign(await docx(p('Built the billing service in Go') + line), parsed(bullets, { skills: SKILLS }), parsed(bullets, { skills: 'Postgres, Go' }))
    expect(await bodyOf(bytes!)).toContain('<w:b/></w:rPr><w:t>Skills:</w:t>')
    expect((await paragraphs(bytes!)).slice(-1)[0]).toBe('Skills: Postgres, Go')
  })

  test('the title line under the name takes the tailored title (#606)', async () => {
    const file = await docx(p('Ada Example', 'Title') + p('Growth and performance marketer', 'Subtitle') + PLAIN)
    const bullets = [['Built the billing service in Go', 'Cut page load time from 3s to 1s', 'Mentored two junior engineers']]
    const { check, bytes } = await tailorDesign(file, parsed(bullets, { headline: 'Growth and performance marketer' }), parsed(bullets, { headline: 'Growth Marketing Manager' }))
    expect(check.headline).toBe(true)
    expect((await paragraphs(bytes!)).slice(0, 2)).toEqual(['Ada Example', 'Growth Marketing Manager'])
    expect(await bodyOf(bytes!)).toContain('<w:pStyle w:val="Subtitle"/>')
  })

  test("a title that shares the name's line isn't matched, and the line stays (#606)", async () => {
    const file = await docx(p('Ada Example | Growth and performance marketer', 'Title') + PLAIN)
    const bullets = [['Built the billing service in Go', 'Cut page load time from 3s to 1s', 'Mentored two junior engineers']]
    const { check, bytes } = await tailorDesign(file, parsed(bullets, { headline: 'Growth and performance marketer' }), parsed(bullets, { headline: 'Growth Marketing Manager' }))
    expect(check.headline).toBe(false)
    expect((await paragraphs(bytes!))[0]).toBe('Ada Example | Growth and performance marketer')
  })

  test("a title shared with a role is found under the name, and a role's own line isn't taken for it (#606)", async () => {
    const roles = (first: string) => ({ ...parsed([['Built the billing service in Go'], ['Cut page load time from 3s to 1s']], { headline: 'Software Engineer' }), experience: [
      { title: first, company: 'Acme', location: '', dates: '2023', bullets: ['Built the billing service in Go'] },
      { title: 'Software Engineer', company: 'Initech', location: '', dates: '2020', bullets: ['Cut page load time from 3s to 1s'] },
    ] })
    const body = (top: string, first: string) => docx(p('Ada Example', 'Title') + top + p(first) + p('Built the billing service in Go') + p('Software Engineer') + p('Cut page load time from 3s to 1s'))
    expect((await tailorDesign(await body(p('Software Engineer', 'Subtitle'), 'Senior Software Engineer'), roles('Senior Software Engineer'))).check.headline).toBe(true)
    expect((await tailorDesign(await body('', 'Software Engineer'), roles('Software Engineer'))).check.headline).toBe(false)
  })

  test("a later role's line above the first bullet isn't taken for the title (#606)", async () => {
    const bullets = ['Built the billing service in Go', 'Cut page load time from 3s to 1s', 'Mentored two junior engineers']
    const resume = (headline: string): TailoredResume => ({ ...parsed([]), headline, experience: [
      { title: 'Founder', company: 'Self-employed', location: '', dates: '2024', bullets: [] },
      { title: 'Software Engineer', company: 'Acme', location: '', dates: '2020', bullets },
    ] })
    const file = await docx(p('Ada Example | Software Engineer', 'Title') + p('Founder') + p('Software Engineer') + bullets.map((b) => p(b)).join(''))
    const { check, bytes } = await tailorDesign(file, resume('Software Engineer'), resume('Backend Engineer'))
    expect(check.headline).toBe(false)
    expect(await paragraphs(bytes!)).toContain('Software Engineer')
  })

  test('two role lines with the title above the first bullet are both left (#606)', async () => {
    const bullets = ['Built the billing service in Go', 'Cut page load time from 3s to 1s', 'Mentored two junior engineers', 'Ran the on-call rotation']
    const resume = (headline: string): TailoredResume => ({ ...parsed([]), headline, experience: [
      { title: 'Software Engineer', company: 'Acme', location: '', dates: '2024', bullets: ['Wrote the release checklist'] },
      { title: 'Software Engineer', company: 'Initech', location: '', dates: '2020', bullets },
    ] })
    const boxed = `<w:p><w:r><w:pict><v:textbox><w:txbxContent>${p('Wrote the release checklist')}</w:txbxContent></v:textbox></w:pict></w:r></w:p>`
    const file = await docx(p('Ada Example | Software Engineer', 'Title') + p('Software Engineer') + boxed + p('Software Engineer') + bullets.map((b) => p(b)).join(''))
    const { check, bytes } = await tailorDesign(file, resume('Software Engineer'), resume('Backend Engineer'))
    expect(check.headline).toBe(false)
    expect((await paragraphs(bytes!)).filter((t) => t === 'Software Engineer')).toHaveLength(2)
  })

  test('a title changed only in case is written too, as "What changed" lists it (#606)', async () => {
    const file = await docx(p('Ada Example', 'Title') + p('Growth marketer', 'Subtitle') + PLAIN)
    const bullets = [['Built the billing service in Go', 'Cut page load time from 3s to 1s', 'Mentored two junior engineers']]
    const { bytes } = await tailorDesign(file, parsed(bullets, { headline: 'Growth marketer' }), parsed(bullets, { headline: 'Growth Marketer' }))
    expect((await paragraphs(bytes!))[1]).toBe('Growth Marketer')
  })

  test('a summary heading over several lines is left alone', async () => {
    const file = await docx(heading('Summary') + p(SUMMARY, 'Normal') + p('Shipped payment systems for marketplaces, logistics firms and two banks.', 'Normal') + PLAIN)
    const bullets = [['Built the billing service in Go', 'Cut page load time from 3s to 1s', 'Mentored two junior engineers']]
    expect((await tailorDesign(file, parsed(bullets))).check.summary).toBe(false)
  })

  test('a non-breaking hyphen matches the parse, as mammoth reads it', async () => {
    const hyphen = '<w:p><w:r><w:t>Ran e</w:t><w:noBreakHyphen/><w:t>commerce checkout</w:t></w:r></w:p>'
    const { check, bytes } = await tailorDesign(await docx(hyphen), parsed([['Ran e‑commerce checkout']]), parsed([['Owned checkout for an online store']]))
    expect(check.matched).toBe(1)
    expect(await bodyOf(bytes!)).not.toContain('noBreakHyphen')
  })

  test('a dropped bullet that anchors a shape is emptied, so the shape stays', async () => {
    const anchored = '<w:p><w:r><w:t>Mentored two junior engineers</w:t></w:r><w:r><w:drawing><wps:txbx><w:txbxContent><w:p><w:r><w:t>SIDEBAR</w:t></w:r></w:p></w:txbxContent></wps:txbx></w:drawing></w:r></w:p>'
    const { bytes } = await tailorDesign(await docx(p('Built the billing service in Go') + anchored),
      parsed([['Built the billing service in Go', 'Mentored two junior engineers']]), parsed([['Shipped a Go billing service']]))
    expect(await bodyOf(bytes!)).toContain('SIDEBAR')
    expect(await bodyOf(bytes!)).not.toContain('Mentored two junior engineers')
  })

  test('no summary in the file is never added, and skills split over lines are kept', async () => {
    const file = await docx(PLAIN + heading('Skills') + p('Go, Postgres', 'Normal') + p('Kubernetes', 'Normal'))
    const bullets = [['Built the billing service in Go', 'Cut page load time from 3s to 1s', 'Mentored two junior engineers']]

    const { check, bytes } = await tailorDesign(file, parsed(bullets, { skills: SKILLS }),
      parsed(bullets, { skills: 'Kubernetes, Go', summary: 'Added summary.' }))

    expect(check).toMatchObject({ summary: false, skills: 'split' })
    const out = await paragraphs(bytes!)
    expect(out).not.toContain('Added summary.')
    expect(out.slice(-2)).toEqual(['Go, Postgres', 'Kubernetes'])
  })

  test('a summary heading over bullets is not a summary, even with prose further down', async () => {
    const file = await docx(heading('Summary') + PLAIN.replace(heading('Experience'), '') + p(SUMMARY, 'Normal'))
    const bullets = [['Built the billing service in Go', 'Cut page load time from 3s to 1s', 'Mentored two junior engineers']]
    const { check } = await tailorDesign(file, parsed(bullets))
    expect(check.summary).toBe(false)
  })

  test('a long skills line above the bullets is skills, not a summary, and the file stays whole', async () => {
    const many = Array.from({ length: 26 }, (_, i) => `Skill${i}`).join(', ')
    const file = await docx(p(`Skills: ${many}`, 'Normal') + PLAIN)
    const bullets = [['Built the billing service in Go', 'Cut page load time from 3s to 1s', 'Mentored two junior engineers']]
    const { check, bytes } = await tailorDesign(file, parsed(bullets, { skills: many }), parsed(bullets, { skills: 'Skill3, Skill1', summary: 'A summary.' }))
    expect(check).toMatchObject({ summary: false, skills: 'reordered' })
    expect((await paragraphs(bytes!))[0]).toBe('Skills: Skill3, Skill1')
  })

  test('long prose further down the page is not taken for a summary', async () => {
    const coursework = 'Relevant coursework: ' + Array.from({ length: 30 }, (_, i) => `Course ${i}`).join(', ')
    const file = await docx(p('Ada Example', 'Title') + p('ada@example.com', 'Normal') + heading('Education') + p('State University', 'Normal') + p('BSc Computer Science', 'Normal') + p(coursework, 'Normal') + PLAIN)
    const bullets = [['Built the billing service in Go', 'Cut page load time from 3s to 1s', 'Mentored two junior engineers']]
    expect((await tailorDesign(file, parsed(bullets))).check.summary).toBe(false)
  })

  test('dropping every bullet in a table cell leaves the cell a paragraph', async () => {
    const table = `<w:tbl><w:tr><w:tc>${p('Built the billing service in Go') + p('Mentored two junior engineers')}</w:tc></w:tr></w:tbl>`
    const { bytes } = await tailorDesign(await docx(p('Cut page load time from 3s to 1s') + table),
      parsed([['Cut page load time from 3s to 1s', 'Built the billing service in Go', 'Mentored two junior engineers']]),
      parsed([['Reduced page load from 3s to 1s']]))
    expect(await bodyOf(bytes!)).toMatch(/<w:tc>\s*<w:p[ >]/)
  })

  test('a tailored resume from a different parse is not placed', async () => {
    const bullets = [['Built the billing service in Go', 'Cut page load time from 3s to 1s', 'Mentored two junior engineers']]
    const { check, bytes } = await tailorDesign(await docx(PLAIN), parsed(bullets), parsed([...bullets, ['Another role']]))

    expect(designUsable(check)).toBe(false)
    expect(bytes).toBeUndefined()
  })

  test("a store client isn't offered a restore that would replace the certificates that stayed (#653)", () => {
    const [some, whole] = [{ key: 'certifications', some: true, index: 1, certifications: ['Food Card'] }, { key: 'summary', index: 0, summary: 'Cook.' }]
    const resume = { certifications: ['WHMIS'], deletedSections: [some, whole] }
    const at = (version: string) => withOlderFields(resume, new Request('https://example.com', { headers: { 'X-Resume-Fields': version } })).deletedSections
    expect(at('3')).toEqual([whole])
    expect(at('4')).toEqual([some, whole])
  })

  test("a store client's folded project matches in full and fills only its bullets, trimmed or not (#190)", async () => {
    const file = await docx(PLAIN + heading('Projects') + p('tidewatch | Go, SQLite', 'Normal') + p('github.com/x/tw', 'Normal') + p('Built uptime monitor') + p('Added alerts'))
    const bullets = [['Built the billing service in Go', 'Cut page load time from 3s to 1s', 'Mentored two junior engineers']]
    const project = (b: string[]) => [{ name: 'tidewatch', tech: 'Go, SQLite', link: 'github.com/x/tw', bullets: b }]
    const older = new Request('https://example.com')
    const parse = withOlderFields(parsed(bullets, { projects: project(['Built uptime monitor', 'Added alerts']) }), older)
    expect((await tailorDesign(file, parse)).check).toMatchObject({ matched: 5, total: 5 })
    const full = await tailorDesign(file, parse, withOlderFields(parsed(bullets, { projects: project(['Shipped an uptime monitor', 'Added Slack alerts']) }), older))
    expect((await paragraphs(full.bytes!)).slice(-4)).toEqual(['tidewatch | Go, SQLite', 'github.com/x/tw', 'Shipped an uptime monitor', 'Added Slack alerts'])
    const trimmed = await tailorDesign(file, parse, withOlderFields(parsed(bullets, { projects: project(['Shipped an uptime monitor']) }), older))
    expect((await paragraphs(trimmed.bytes!)).slice(-3)).toEqual(['tidewatch | Go, SQLite', 'github.com/x/tw', 'Shipped an uptime monitor'])
  })
})
