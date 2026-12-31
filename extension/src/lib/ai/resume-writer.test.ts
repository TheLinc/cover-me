import { describe, expect, test } from 'vitest'
import type { ParsedResume, TailoredResume } from '../../types'
import type { KeywordMatch } from './ats-score'
import { RESUME_TEMPLATES, tailoredResumePdf } from '../pdf/resume'
import { chosenOrder, restoreSection, shownSections, withSections } from '../resume-edit'
import { applyFixes, buildCheckPrompt, buildPrompt, finishTailored, matchKeywords, movedUp, ordered, pageLimit, pageRoom, parseCheck, parseDraft, printedLines, type TailorInput } from './resume-writer'
import { resumePages } from '../pdf/layout'

const reply = (summary: string) => JSON.stringify({ summary, experience: [{ job: 0, text: 'Led {setup} of 3 sites', from: [0] }] }, null, 2)

describe('parseDraft', () => {
  test('reads fenced JSON and JSON wrapped in prose', () => {
    expect(parseDraft('```json\n' + reply('a') + '\n```').summary).toBe('a')
    expect(parseDraft('Here is the resume:\n' + reply('a') + '\nHope that helps.').summary).toBe('a')
  })

  // Seen in the 2026-10-09 full eval: the model emits the JSON, then corrects itself (#9).
  test('takes the corrected object when the model revises its own output', () => {
    expect(parseDraft(reply('first') + '\n\nWait, the evidence for {Accessibility} must be verbatim.\n\n' + reply('corrected')).summary).toBe('corrected')
  })

  test('ignores braces inside strings', () => {
    expect(parseDraft(reply('uses } and { in text')).experience).toEqual([{ job: 0, text: 'Led {setup} of 3 sites', from: [0] }])
  })

  test('falls back to the last complete object when a later one is cut off', () => {
    expect(parseDraft(reply('complete') + '\n\nWait, fixing:\n{"summary": "cut off", "experience": [').summary).toBe('complete')
  })

  test('keeps its two error messages', () => {
    expect(() => parseDraft('not json at all')).toThrow('AI returned invalid JSON')
    expect(() => parseDraft('{"summary": "no experience"}')).toThrow('AI returned incomplete response')
  })

  test("refuses lines that don't name their job, so one employer's work never prints under another (#653)", () => {
    const closedEarly = '{"summary": "", "experience": [{"bullets": [{"text": "Ran payroll", "from": [0]}]}, {"bullets": [{"text": "Booked travel", "from": [1]}]}]}, {"bullets": []}], "skills": []}'
    expect(() => parseDraft(closedEarly)).toThrow('AI returned incomplete response')
  })
})

test('parseCheck reads fixes and skips broken ones; anything else is unreadable', () => {
  const c = parseCheck('```json\n{"fixes": [{"line": "e0b0", "was": "Led", "now": "Helped run"}, {"line": "e0b1"}, null], "dropSkills": ["AI", ""]}\n```')!
  expect(c.fixes).toEqual([{ line: 'e0b0', was: 'Led', now: 'Helped run' }])
  expect(c.dropSkills).toEqual(['AI'])
  expect(c.restore.size).toBe(0)
  expect(parseCheck("Sorry, I can't help with that.")).toBeNull()
  expect(parseCheck('{"flags": []}')).toBeNull()
})

type Line = string | { text: string; from: number[]; rank?: number }
interface Run {
  upload?: Partial<ParsedResume>
  posting?: string
  title?: string
  text?: string
  check?: object | Error | ((prompt: string) => object)
  match?: Partial<KeywordMatch>
  input?: Partial<TailorInput<ParsedResume>>
  pages?: (resume: object) => number
  ties?: Array<{ skill: string; via: string; points: number }>
}
const COOK = { title: 'Line Cook', company: 'Fonda', location: 'Austin, TX', dates: 'Jan 2020 – Dec 2022' }
const BULLETS = ['Ran the grill station on weekend nights', 'Prepped sauces for a 40-item menu', 'Closed the line and logged waste', 'Trained new cooks on plating']
const resumeOf = (r: Partial<ParsedResume> = {}) => ({ name: 'Ana Ruiz', email: 'ana@example.com', phone: '', website: '', experience: [{ ...COOK, bullets: BULLETS }], education: [], ...r }) as ParsedResume
const same = (bullets: string[]): Line[] => bullets.map((text, i) => ({ text, from: [i] }))

const flat = (entry: 'job' | 'project', list: Array<{ bullets: Line[] }> = []) =>
  list.flatMap(({ bullets }, i) => bullets.map((b) => ({ [entry]: i, ...(typeof b === 'string' ? { text: b } : b) })))

async function run(draft: { summary?: string; experience?: Array<{ bullets: Line[] }>; projects?: Array<{ bullets: Line[] }>; [k: string]: unknown }, o: Run = {}) {
  const upload = resumeOf(o.upload)
  const prompts: string[] = []
  const input: TailorInput<ParsedResume> = { job: { title: o.title ?? 'Cook', company: 'Acme', description: o.posting ?? 'Line cook for a busy kitchen.' }, resumeText: o.text ?? '', upload, ...o.input }
  const { resume, report } = await finishTailored(input, JSON.stringify({ ...draft, experience: flat('job', draft.experience ?? upload.experience.map((e) => ({ bullets: same(e.bullets) }))), ...(draft.projects && { projects: flat('project', draft.projects) }) }), {
    pages: o.pages ?? resumePages, ties: Promise.resolve(o.ties), ask: async (p) => {
      prompts.push(p)
      if (o.check instanceof Error) throw o.check
      return JSON.stringify(typeof o.check === 'function' ? o.check(p) : { fixes: [], ...o.check })
    },
    ...(o.match ? { match: Promise.resolve(o.match as KeywordMatch) } : {}),
  })
  return { resume: resume as unknown as TailoredResume, report, prompt: prompts[0], calls: prompts.length }
}

describe('years of experience, counted from the dates (R3, #653)', () => {
  const summary = 'Cook with [years] in restaurants. Runs the grill.'
  const years = async (dates: string[], yearsFrom: unknown, posting?: string) =>
    (await run({ summary, noYears: 'Cook with experience in restaurants.', yearsFrom }, { posting, upload: { experience: dates.map((d) => ({ ...COOK, dates: d, bullets: BULLETS })) } })).resume.summary

  test('fills the figure from the jobs named, rounded down', async () => {
    expect(await years(['Jan 2020 – Dec 2022'], [0])).toBe('Cook with 3 years in restaurants. Runs the grill.')
    expect(await years(['Jan 2020 – Jun 2023', 'Jan 2015 – Dec 2016'], [0])).toBe('Cook with 3+ years in restaurants. Runs the grill.')
    expect(await years(['Jan 2020 – Jun 2023', 'Jan 2015 – Dec 2016'], [0, 1, 7])).toBe('Cook with 5+ years in restaurants. Runs the grill.')
  })

  test('jobs held at the same time count once', async () => {
    expect(await years(['Jan 2020 – Dec 2022', 'Jan 2021 – Dec 2022'], [0, 1])).toContain('with 3 years in')
  })

  test('a date the reader can\'t place never turns a long career into a short one', async () => {
    const from = new Date().getFullYear() - 12
    for (const dates of [`Since ${from}`, `${from} –`, `Sep-${from} – Present`, `${from} – Till date`, `${from} – Ongoing`]) {
      expect(await years([dates], [0])).toMatch(/with 1[12]\+? years in/)
      expect(pageLimit([{ dates }, { dates: 'Jan 2008 – Dec 2009' }])).toBe(2)
    }
    expect(await years(['01/10 – Present', 'Jan 2008 – Dec 2009'], [0, 1])).toContain('with experience in')
    expect(pageLimit([{ dates: '01/10 – Present' }, { dates: 'Jan 2008 – Dec 2009' }])).toBe(2)
    for (const dates of ['Summer 2023', 'May – August 2023', 'Jun - Aug 2022', 'Sept–Dec 2021', 'Spring - Fall 2020']) {
      expect(pageLimit([{ dates: 'Jan 2024 – Dec 2025' }, { dates }])).toBe(1)
      expect(await years(['Jan 2023 – Dec 2025', dates], [0])).toContain('with 3 years in')
    }
  })

  test('the way a date is written never changes the page limit or the count', async () => {
    const forms = [['Jan 2019 – Nov 2021', 'Dec 2021 – Nov 2024'], ['15 Jan 2019 – 3 Nov 2021', '1st Dec 2021 – 3 Nov 2024'], ['Jan 15, 2019 – Nov 3, 2021', 'Dec 1, 2021 – Nov 3, 2024'], ['01.2019 – 11.2021', '12.2021 – 11.2024'], ['2019-01 – 2021-11', '2021-12-01 to 2024-11-03'], ['01-2019 – 11-2021', '12-2021 – 11-2024'], ['Jan-2019 – Nov-2021', 'Dec-2021 – Nov-2024'], ['2019/01 – 2021/11', '2021.12 – 2024.11'], ['2019-01–2021-11', '2021-12-2024-11'], ['15th of January 2019 – 3rd of November 2021', '1st of December 2021 – 3rd of November 2024']]
    for (const dates of forms) {
      expect(pageLimit(dates.map((d) => ({ dates: d }))), dates[0]).toBe(2)
      expect(await years(dates, [0, 1]), dates[0]).toContain('with 5+ years in')
    }
    for (const dates of ['2020-01 – Mar 2025', '2020/01 – 03/2025']) expect(await years([dates], [0]), dates).toContain('with 5+ years in')
    expect(await years(['2010-12'], [0])).toContain('with experience in')
    for (const dates of ['2010-12', '2010-12 (contract)']) expect(pageLimit([{ dates }, { dates: 'Jan 2021 – Dec 2023' }]), dates).toBe(2)
  })

  test('stops at 15+, unless the posting asks for more', async () => {
    expect(await years(['Jan 1996 – Dec 2022'], [0])).toContain('with 15+ years in')
    expect(await years(['Jan 1996 – Dec 2022'], [0], 'Needs 20 years of experience.')).toContain('with 20+ years in')
  })

  test("a company's age doesn't lift the cap", async () => {
    expect(await years(['Jan 1996 – Dec 2022'], [0], 'Family run for 50 years. Kitchen experience a plus.')).toContain('with 15+ years in')
  })

  test('work that began partway through a job counts from then, however the dates are written, and never from before the job', async () => {
    for (const dates of ['Jan 2010 – Dec 2020', 'Jan 2010 to Dec 2020']) {
      expect(await years([dates], [{ job: 0, since: 'Jan 2018' }])).toContain('with 3 years in')
      expect(await years([dates], [{ job: 0, since: 'Jan 2001' }])).toContain('with 11 years in')
    }
  })

  test("a start in any form counts, and one nobody can read counts nothing", async () => {
    for (const since of [2018, '2018', '2018-03', '03/2018', 'mid-2018', 'Sept. 2018']) expect(await years(['Jan 2010 – Dec 2020'], [{ job: 0, since }])).toContain('with 2+ years in')
    expect(await years(['Sep-2010 - May 2020'], [{ job: 0, since: '2018' }])).toContain('with 1+ years in')
    expect(await years(['Jan 2010 – Dec 2020'], [{ job: 0, since: 'later on' }])).toContain('with experience in')
  })

  test("the writer's own sentence without the count is used when the count is left out", async () => {
    const short = async (summary: string, noYears?: unknown) => (await run({ summary, noYears, yearsFrom: [] })).resume.summary
    expect(await short('Bookkeeper who has run payroll for [years] at a 40-person firm. Knows QuickBooks.', 'Bookkeeper who has run payroll at a 40-person firm.')).toBe('Bookkeeper who has run payroll at a 40-person firm. Knows QuickBooks.')
    expect(await short('Office manager returning after a career break, with [years] at a dental office. Knows Dentrix.', 'Office manager returning after a career break, with dental office experience.')).toBe('Office manager returning after a career break, with dental office experience. Knows Dentrix.')
    expect(await short('Cook with [years] in kitchens. Runs the grill.', 'Cook in kitchens. Runs the grill.')).toBe('Cook in kitchens. Runs the grill.')
    expect(await short('Cook with [years] in kitchens. Runs the grill.', 'Cook in kitchens')).toBe('Cook in kitchens. Runs the grill.')
    expect(await short('Runs the grill. Brings [years] of it.', 'Runs the grill.')).toBe('Runs the grill.')
    for (const none of [undefined, '', 'Cook with [years].', 7]) expect(await short('Cook with [years] in kitchens. Runs the grill.', none)).toBe('Runs the grill.')
  })

  test('one count is never used twice', async () => {
    const filled = async (summary: string) => (await run({ summary, noYears: 'Cook in kitchens.', yearsFrom: [0] })).resume.summary
    expect(await filled('Cook with over [years] in kitchens. Runs the grill.')).toBe('Cook with 3 years in kitchens. Runs the grill.')
    expect(await filled('Cook with [years] in kitchens, [years] managing. Runs the grill.')).toBe('Cook in kitchens. Runs the grill.')
    expect(await filled('Cook with [years] in kitchens. Brings [years] of managing.')).toBe('Cook with 3 years in kitchens.')
  })

  test('a day in the date is never read as its month, and years alone count the difference', async () => {
    const y = new Date().getFullYear()
    expect(await years(['06/15/2019 – 06/20/2022'], [0])).toContain('with 3+ years in')
    expect(await years(['15/06/2019 – 20/06/2022'], [0])).toContain('with 3+ years in')
    expect(await years(['2019 – 2020'], [0])).toContain('with 1 year in')
    expect(await years(['2015 – 2018', '2018 – 2020'], [0, 1])).toContain('with 5 years in')
    expect(await years([`${y - 1} – ${y + 2}`], [0])).not.toMatch(/[2-9]\+? years/)
    expect(await years([`${y - 2} – Present`], [0])).not.toContain('2+ years')
  })

  test('says "experience" when there is no year to state, or it falls short of the posting', async () => {
    expect(await years(['Jan 2022 – Jun 2022'], [0])).toBe('Cook with experience in restaurants. Runs the grill.')
    expect(await years(['Jan 2020 – Dec 2022'], [])).toBe('Cook with experience in restaurants. Runs the grill.')
    expect(await years(['Jan 2020 – Dec 2022'], [0], 'At least 5 years of kitchen experience.')).toBe('Cook with experience in restaurants. Runs the grill.')
    expect(await years(['Jan 2020 – Dec 2022'], [0], '3 - 5 years of kitchen experience.')).toContain('with 3 years in')
    expect(await years(['Jan 2020 – Dec 2022'], [0], 'At least 2 years of kitchen experience.')).toContain('with 3 years in')
  })

  test("a count the model wrote itself is cut unless the dates or the applicant's own summary hold it", async () => {
    const wrote = { summary: 'Cook with 12 years in restaurants. Runs the grill.' }
    expect((await run(wrote)).resume.summary).toBe('Runs the grill.')
    expect((await run(wrote, { text: 'Ana Ruiz\nCook with 12 years in restaurants.' })).resume.summary).toBe(wrote.summary)
  })
})

describe('the resume check (#653)', () => {
  const over = [{ text: 'Led the grill team on weekend nights', from: [0] }, ...same(BULLETS).slice(1)]

  test('is one call, shows each line with its source, and its corrections are used', async () => {
    const { resume, report, prompt, calls } = await run({ experience: [{ bullets: over }] }, { check: { fixes: [{ line: 'e0b0', was: 'Led the grill team', now: 'Ran the grill station' }] } })
    expect(calls).toBe(1)
    expect(prompt).toMatch(/^RESUME CHECK\./)
    expect(prompt).toContain(`e0b0: Led the grill team on weekend nights\n   built from Line Cook, Fonda: ${BULLETS[0]}`)
    expect(resume.experience[0].bullets[0]).toBe(BULLETS[0])
    expect(report.fixed).toHaveLength(1)
  })

  test('a correction swaps whole words only', () => {
    const fix = (was: string, now: string, line: string) => applyFixes([{ line: 'e0b0', was, now }], 'e0b0', line)
    expect(fix('led', 'helped with', 'Scheduled 12 cooks and led training')).toBe('Scheduled 12 cooks and helped with training')
    expect(fix(' and won an award', '', 'Ran the grill and won an award')).toBe('Ran the grill')
    expect(fix('Led', 'Built', 'Led payroll services in .NET Core , Azure')).toBe('Built payroll services in .NET Core, Azure')
    expect(fix('$2M (net)', '$2M', 'Saved $2M (net) a year')).toBe('Saved $2M a year')
    expect(fix('owned', 'ran', 'Scheduled 12 cooks')).toBeUndefined()
  })

  test("a line whose correction can't be used goes back to their own words, and a summary sentence goes", async () => {
    const award = [{ text: 'Won the regional chef award', from: [0] }, ...same(BULLETS).slice(1)]
    for (const [was, now] of [['Won the regional chef award', ''], ['Won the regional chef award', 'Trained new hires'], ['Won a national award', 'Ran the grill']]) {
      const { resume, report } = await run({ summary: 'Line cook. Won the regional chef award.', experience: [{ bullets: award }] }, { check: { fixes: [{ line: 'e0b0', was, now }, { line: 'summary', was: 'Won a regional chef award', now: '' }] } })
      expect(resume.experience[0].bullets).toEqual(BULLETS)
      expect(resume.summary).toBe('Line cook.')
      expect(report.reverted).toContain('Won the regional chef award')
    }
  })

  test('a summary claim the check misquotes still goes', async () => {
    const { resume } = await run({ summary: 'Line cook. Directed kitchen operations company-wide.' }, { check: { fixes: [{ line: 'summary', was: 'led operations for every company site', now: 'ran one kitchen' }] } })
    expect(resume.summary).toBe('Line cook.')
  })

  test("a line kept in the applicant's own words is not the check's to change", async () => {
    const { resume } = await run({}, { check: { fixes: [{ line: 'e0b1', was: ' for a 40-item menu', now: '' }] } })
    expect(resume.experience[0].bullets).toEqual(BULLETS)
  })

  test('drops a skill the resume does not show, never one it names', async () => {
    const { resume } = await run({ skills: [{ skill: 'menu costing', evidence: 'Closed the line and logged waste' }, { skill: 'grill' }] },
      { upload: { skills: 'grill, sauces' }, check: { dropSkills: ['menu costing', 'grill'] } })
    expect(resume.skills).toBe('grill')
  })

  test("brings back a bullet that proves what the posting asks for, at most three and none that wasn't left out", async () => {
    const { resume, report, prompt } = await run({ experience: [{ bullets: same(BULLETS).slice(0, 2) }] },
      { check: { restore: [{ line: 'e0x3', text: 'Trained new cooks' }, { line: 'e0x0', text: 'Ran the grill twice' }] } })
    expect(prompt).toContain(`e0x3: ${BULLETS[3]}`)
    expect(resume.experience[0].bullets).toEqual([BULLETS[0], BULLETS[1], 'Trained new cooks'])
    expect(report.restored).toEqual(['Trained new cooks'])
  })

  test('when it fails, the resume still comes back, without the unproven skills', async () => {
    const { resume, report } = await run({ summary: 'Cook who runs the grill.', skills: [{ skill: 'menu costing', evidence: 'logged waste' }, { skill: 'grill' }] }, { upload: { skills: 'grill, sauces' }, check: new Error('529') })
    expect(report.checkFailed).toBe(true)
    expect(resume.summary).toBe('Cook who runs the grill.')
    expect(resume.skills).toBe('grill')
  })

  test('a wrong figure in one clause never costs the summary its opening sentence', async () => {
    const after = async (opening: string, was = '', now = '') =>
      (await run({ summary: `${opening} Preps sauces.` }, { check: { fixes: was ? [{ line: 'summary', was, now }] : [] } })).resume.summary
    const opening = 'Line cook with 3 years on the grill every night, moving into a Cook role.'
    expect(await after(opening, 'every night', 'every night, 77 of them on sauces,')).toBe(`${opening} Preps sauces.`)
    for (const s of ['Reliable, bilingual line cook with 77 covers.', 'With 3 years on the grill, serves 77 covers, moving into a Cook role.', 'Line cook with 3 years on grill, sauces and 77 covers.', 'Line cook with 3 years (grill, 77 covers, closing nightly).', 'Line cook with 3 years, serving 77 regulars, whose orders sell out.', 'Line cook with 3 years on the grill, leading 77 cooks, training them on plating.'])
      expect(await after(s)).toBe('Preps sauces.')
  })

  test('a correction never leaves doubled punctuation', async () => {
    const after = async (now: string) => (await run({ summary: 'Line cook on the grill every night. Uses Java, .NET.' }, { check: { fixes: [{ line: 'summary', was: 'every night', now }] } })).resume.summary
    for (const now of ['most nights,', 'most nights.', 'most nights,,', 'most nights;']) expect(await after(now)).toBe('Line cook on the grill most nights. Uses Java, .NET.')
  })

  test('a figure from nowhere goes to the check, and the line goes back to theirs if it stays', async () => {
    const bullets = [{ text: 'Ran the grill station for 300 covers', from: [0] }, ...same(BULLETS).slice(1)]
    const { resume, report, prompt } = await run({ experience: [{ bullets }] })
    expect(prompt).toContain("e0b0: has a figure the resume doesn't")
    expect(resume.experience[0].bullets[0]).toBe(BULLETS[0])
    expect(report.reverted).toEqual(['Ran the grill station for 300 covers'])
  })

  test('a joined line that has to go back gives back every bullet it was built from', async () => {
    const bullets = [{ text: 'Ran the grill for 300 covers and prepped sauces', from: [0, 1] }, ...same(BULLETS).slice(2)]
    expect((await run({ experience: [{ bullets }] })).resume.experience[0].bullets).toEqual(BULLETS)
  })

  test('a requirement only the posting names is sent to the check, then reverted', async () => {
    const bullets = [{ text: 'Ran the grill station to HACCP standards', from: [0] }, ...same(BULLETS).slice(1)]
    const o = { posting: 'Cook for a kitchen that follows HACCP daily.' }
    const { resume, prompt } = await run({ experience: [{ bullets }] }, o)
    expect(prompt).toContain('names "HACCP", which the resume doesn\'t')
    expect(resume.experience[0].bullets[0]).toBe(BULLETS[0])
  })

  test('the notes are a source for both calls', () => {
    const input = { job: { title: 'Cook', company: 'Acme', description: 'Cook' }, resumeText: 'Ana Ruiz', upload: resumeOf(), supplemental: 'Holds a ServSafe card.' }
    expect(buildPrompt(input)).toContain('Holds a ServSafe card.')
    expect(buildCheckPrompt(resumeOf(), { experience: [[]], projects: [] }, resumeOf(), { text: 'Ana Ruiz', notes: 'Holds a ServSafe card.', job: input.job })).toContain('Holds a ServSafe card.')
  })
})

describe("the applicant's own words outside the parse (#653)", () => {
  test('a summary sentence built on their own summary survives the guards', async () => {
    const posting = 'HVACR Technician. Our HVACR team serves grocery stores.'
    const summary = 'HVACR cook with twelve years in kitchens. Runs the grill.'
    expect((await run({ summary }, { posting })).resume.summary).not.toContain('HVACR')
    expect((await run({ summary }, { posting, text: 'Ana Ruiz\nHVACR cook with twelve years in kitchens.' })).resume.summary).toBe(summary)
  })

  test("a correction can't take the job they want out of the summary (R2, #653)", async () => {
    const o = { title: 'Pastry Chef', posting: 'We are hiring a Pastry Chef.' }
    const goal = 'Looking to do this work as a Pastry Chef.'
    const summary = `Line cook who led the grill. ${goal}`
    const at = async (was: string, now: string) => (await run({ summary }, { ...o, check: { fixes: [{ line: 'summary', was, now }] } })).resume.summary
    expect(await at('as a Pastry Chef', 'full time')).toBe(summary)
    expect(await at(goal, 'Looking to do this work full time.')).toBe(summary)
    expect(await at(goal, '')).toBe('Line cook who led the grill.')
    expect(await at('led the grill', 'ran the grill')).toBe(`Line cook who ran the grill. ${goal}`)
    expect((await run({ summary: 'Line cook moving into a Pastry Chef role.' }, { ...o, check: { fixes: [{ line: 'summary', was: 'Pastry Chef role', now: 'new role' }] } })).resume.summary).toBe('Line cook moving into a Pastry Chef role.')
  })

  test('a correction to a claim beside the job they want still applies (#653)', async () => {
    const at = async (summary: string, was: string, now: string) => (await run({ summary }, { title: 'Pastry Chef', posting: 'We are hiring a Pastry Chef.', check: { fixes: [{ line: 'summary', was, now }] } })).resume.summary
    expect(await at('Pastry Chef who runs the grill. Looking to do this work as a Pastry Chef.', 'Pastry Chef', 'Line cook')).toBe('Line cook who runs the grill. Looking to do this work as a Pastry Chef.')
    expect(await at('Line cook moving into a Pastry Chef role after running a hotel pastry kitchen.', 'running a hotel pastry kitchen', 'running a grill station')).toBe('Line cook moving into a Pastry Chef role after running a grill station.')
    expect(await at('Line cook on the grill. Looking to bring award-winning pastry work into a Pastry Chef role.', 'award-winning pastry work', 'grill work')).toBe('Line cook on the grill. Looking to bring grill work into a Pastry Chef role.')
    const false1 = 'Line cook moving into a Pastry Chef role after running a hotel pastry kitchen.'
    expect(await at(false1, 'Pastry Chef role after running a hotel pastry kitchen', 'Pastry Chef role after running a grill station')).toBe('Line cook moving into a Pastry Chef role after running a grill station.')
    expect(await at(`${false1} Closes the line and trains new cooks.`, 'moving into a Pastry Chef role after running a hotel pastry kitchen', 'who ran a grill station')).toBe('Line cook who ran a grill station. Closes the line and trains new cooks.')
    expect(await at('Award-winning baker moving into a Pastry Chef role.', 'Award-winning baker moving into a', 'Line cook moving into a')).toBe('Line cook moving into a Pastry Chef role.')
    const twice = 'Line cook who trained Chefs. Looking to do this work as a Pastry Chef.'
    expect(await at(twice, 'Chef', 'full time')).toBe(twice)
    const later = 'Line cook moving into a new field. Looking to do this work as a Pastry Chef.'
    expect(await at(later, 'as a Pastry Chef', 'full time')).toBe(later)
  })

  test.each(['Seeking a', 'Looking for a', 'Looking to step into a', 'Stepping up into a', 'Looking to take on a', 'Ready to become a'])('"%s" says what they want too (#653)', async (lead) => {
    const summary = `Line cook who ran the grill. ${lead} Salesforce Administrator role.`
    const at = async (check = {}) => (await run({ summary }, { title: 'Salesforce Administrator', posting: 'Salesforce Administrator to keep Salesforce clean.', check })).resume.summary
    expect(await at()).toBe(summary)
    expect(await at({ fixes: [{ line: 'summary', was: 'Salesforce Administrator', now: 'new' }] })).toBe(summary)
  })

  test("the title of the job they want isn't cut to save a repeat (R2, #653)", async () => {
    const o = { title: 'Payroll Specialist', posting: 'Payroll Specialist. Payroll experience, payroll systems and payroll tax. Payroll every week.', upload: { experience: [{ ...COOK, bullets: ['Ran payroll for 40 staff', 'Fixed payroll errors', 'Filed payroll tax'] }] }, match: { tier1Covered: [], tier1Missing: ['grill'], tier2Covered: ['payroll'], tier2Missing: [] } }
    const bullets = same(['Ran payroll for 40 staff', 'Fixed payroll errors', 'Filed payroll tax'])
    const summary = 'Line cook who ran the grill. Looking for a Payroll Specialist role.'
    const { resume, prompt } = await run({ summary, experience: [{ bullets }] }, o)
    expect(resume.summary).toBe(summary)
    expect(prompt).not.toMatch(/summary: .*"payroll/i)
    expect((await run({ summary: 'Line cook who ran the grill. Runs payroll for staff and checks payroll tax on every payroll.', experience: [{ bullets }] }, o)).prompt).toMatch(/summary: .*"payroll/i)
  })

  test('stepping up as the title is a claim, not a goal (#653)', async () => {
    const summary = 'Line cook who ran the grill. Stepping up as a Salesforce Administrator on weekends.'
    expect((await run({ summary }, { title: 'Salesforce Administrator', posting: 'Salesforce Administrator to keep Salesforce clean.' })).resume.summary).toBe('Line cook who ran the grill.')
  })

  test('the check can take out a title the posting wants a licence for (#636)', async () => {
    const summary = 'Line cook who ran the grill. Looking to do this work as an Industrial Electrician.'
    const at = async (posting: string) => (await run({ summary }, { title: 'Industrial Electrician', posting, check: { fixes: [{ line: 'summary', was: 'work as an Industrial Electrician', now: 'kind of maintenance work' }] } })).resume.summary
    expect(await at('Industrial Electrician with a 442A licence.')).toBe('Line cook who ran the grill. Looking to do this kind of maintenance work.')
    expect(await at("Industrial Electrician. Driver's licence needed.")).toBe(summary)
  })

  test("a number in the posting's title costs no sentence, and any other number still does (#653)", async () => {
    const o = { title: 'B2B Tier 2 Support Lead', posting: 'B2B support.' }
    const wants = 'Line cook who ran the grill, moving into a B2B Tier 2 Support Lead role. Closes the line.'
    expect((await run({ summary: wants }, o)).resume.summary).toBe(wants)
    expect((await run({ summary: 'Closes the line. Moving into a Tier 900 Support Lead role.' }, o)).resume.summary).toBe('Closes the line.')
  })

  test('a tool in the title of the job they want costs no sentence, and a claim of it still does (#653)', async () => {
    const o = { title: 'Salesforce Administrator', posting: 'Salesforce Administrator to keep Salesforce clean.' }
    const wants = 'Line cook who ran the grill and trained cooks, moving into a Salesforce Administrator role. Closes the line.'
    const { resume, prompt } = await run({ summary: wants }, o)
    expect(resume.summary).toBe(wants)
    expect(prompt).not.toContain('names "Salesforce"')
    expect((await run({ summary: 'Line cook who ran the grill. Runs Salesforce daily, moving into a Salesforce Administrator role.' }, o)).resume.summary).toBe('Line cook who ran the grill.')
  })

  test("the posting's title stays in the summary once the check passed it, and goes when the check is down (#218)", async () => {
    const o = { title: 'Pastry Chef', posting: 'We are hiring a Pastry Chef.' }
    const summary = 'Pastry Chef who runs the grill.'
    expect((await run({ summary }, o)).resume.summary).toBe(summary)
    expect((await run({ summary }, { ...o, check: new Error('529') })).resume.summary).toBe('')
  })
})

describe('skills (R10, #653)', () => {
  const skills = async (list: unknown[], own: string, posting: string) => (await run({ skills: list }, { upload: { skills: own }, posting })).resume.skills

  test('a skill the posting names comes back when the draft left it out', async () => {
    expect(await skills([{ skill: 'Toast' }], 'Toast, Excel, Photoshop', 'Toast and Excel')).toBe('Toast, Excel')
  })

  test("the posting's longer name for their tool gives back their own", async () => {
    expect(await skills([{ skill: 'AutoCAD Civil 3D' }, { skill: 'HydroCAD' }], 'Civil 3D, HydroCAD', 'You will use AutoCAD Civil 3D daily.')).toBe('Civil 3D, HydroCAD')
    expect(await skills([{ skill: 'AP/AR', evidence: 'accounts payable, accounts receivable' }, { skill: 'payroll' }], 'payroll, accounts payable, accounts receivable', 'Handle AP/AR in QuickBooks Online.')).toBe('accounts payable, accounts receivable, payroll')
  })

  test("the posting's short form gives back their own skills, whatever evidence came with it", async () => {
    const own = 'payroll, accounts payable, accounts receivable'
    for (const evidence of ['accounts payable and accounts receivable', 'accounts payable', undefined]) {
      expect(await skills([{ skill: 'AP/AR', evidence }, { skill: 'payroll' }], own, 'Handle AP/AR and payroll.')).toBe('accounts payable, accounts receivable, payroll')
    }
  })

  test('a skill the posting writes in lowercase comes back too', async () => {
    expect(await skills([{ skill: 'Excel' }], 'Payroll, Scheduling, Vendor lists, Excel, Photoshop', 'You run payroll, scheduling and vendor lists.')).toBe('Excel, Payroll, Scheduling, Vendor lists')
  })

  test("a group label can't name a tool they don't have, or one the check turned down", async () => {
    const names = ['Payroll', 'Scheduling', 'QuickBooks', 'Excel', 'Outlook', 'Filing', 'Travel', 'Onboarding']
    const list = (label: string) => names.map((skill, i) => ({ skill, category: i < 4 ? label : 'Office' }))
    const labels = async (label: string, check = {}) => (await run({ skills: list(label) }, { upload: { skills: names.join(', ') }, posting: `NetSuite and SAP. CRM. ${names.join(', ')}`, check })).resume.skills!
    for (const label of ['NetSuite ERP', 'SAP and payroll', 'CPA accounting']) expect(await labels(label)).not.toMatch(/NetSuite|SAP|CPA/)
    expect(await labels('CRM')).toContain('CRM: ')
    const dropped = await labels('Audit', { dropSkills: ['Audit'] })
    expect(dropped).not.toContain('Audit')
    expect(dropped).toBe('Office: Outlook, Filing, Travel, Onboarding\nOther skills: Payroll, Scheduling, QuickBooks, Excel')
    for (const name of names) expect(dropped).toContain(name)
  })

  test("software isn't filed under another group when the posting's own systems share its label", async () => {
    const names = ['HMDA', 'Reg Z', 'FCRA', 'monitoring', 'policy writing', 'Excel', 'SharePoint', 'Outlook']
    const listed = async (label: string, posting: string) => (await run({ skills: names.map((skill, i) => ({ skill, category: i < 3 ? 'Regulations' : i < 5 ? 'Program' : label })) }, { upload: { skills: names.join(', ') }, posting: `${posting} ${names.join(', ')}` })).resume.skills
    expect(await listed('Systems', 'You know Compliance Management Systems.')).toContain('Systems: Excel, SharePoint, Outlook')
    expect(await listed('Microsoft Office', 'You use Microsoft Teams.')).toContain('Microsoft Office: Excel, SharePoint, Outlook')
    const canva = ['Canva', 'Google Docs', 'Trello', 'Slack', 'filing', 'typing', 'scheduling', 'phones']
    const word = await run({ skills: canva.map((skill, i) => ({ skill, category: i < 4 ? 'Microsoft Office' : i < 6 ? 'Desk work' : 'Front desk' })) }, { upload: { skills: canva.join(', '), experience: [{ ...COOK, bullets: ['Grew sales by word of mouth'] }] }, posting: 'You use Microsoft Office.' })
    expect(word.resume.skills).not.toContain('Microsoft')
    expect(await listed('NetSuite tools', 'You know NetSuite.')).toBe('Regulations: HMDA, Reg Z, FCRA\nProgram: monitoring, policy writing\nOther skills: Excel, SharePoint, Outlook')
  })

  test('skills under a refused label print even when the writer made six groups', async () => {
    const names = ['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'zeta', 'eta', 'theta']
    const skills = [...names.map((skill, i) => ({ skill, category: `Kind ${'abcdef'[i % 6]}` })), { skill: 'QuickBooks', category: 'NetSuite tools' }]
    expect((await run({ skills }, { upload: { skills: [...names, 'QuickBooks'].join(', ') }, posting: 'NetSuite or QuickBooks.' })).resume.skills).toContain('Other skills: QuickBooks')
  })

  test('a skill the writer listed with other details is not added back beside it', async () => {
    const posting = 'Advanced Excel and payroll.'
    const listed = async (skill: string) => (await run({ skills: [{ skill, evidence: 'Excel (VLOOKUP, charts)' }, { skill: 'payroll' }] }, { upload: { skills: 'Excel (VLOOKUP, charts), payroll', experience: [{ ...COOK, bullets: ['Wrote macros'] }] }, posting })).resume.skills
    expect(await listed('Excel (VLOOKUP, macros)')).toBe('Excel (VLOOKUP, macros), payroll')
    expect(await listed('Excel (VLOOKUP)')).toBe('Excel (VLOOKUP, charts), payroll')
    const sql = await run({ skills: [{ skill: 'SQL Server' }, { skill: 'payroll' }] }, { upload: { skills: 'SQL, SQL Server, payroll' }, posting: 'SQL and payroll.' })
    expect(sql.resume.skills).toBe('SQL Server, payroll, SQL')
    const charts = await run({ skills: [{ skill: 'Excel (macros)', evidence: 'Excel (VLOOKUP, charts)' }] }, { upload: { skills: 'Excel (VLOOKUP, charts)', experience: [{ ...COOK, bullets: ['Wrote macros'] }] }, posting: 'Excel charts.' })
    expect(charts.resume.skills).toContain('charts')
  })

  test('a skill turned down goes in every form it was listed in', async () => {
    const o = { upload: { skills: 'SAP, knife skills', experience: [{ ...COOK, bullets: ['Logged waste and menu costs in SAP'] }] }, posting: 'ERP and budgeting. SAP. Knife skills.' }
    const pair = [{ skill: 'menu costing, budgeting', evidence: 'Logged waste' }, { skill: 'knife skills' }]
    expect((await run({ skills: pair }, { ...o, check: new Error('timed out') })).resume.skills).toBe('knife skills, SAP')
    expect((await run({ skills: pair }, { ...o, check: { dropSkills: ['menu costing, budgeting'] } })).resume.skills).toBe('knife skills, SAP')
    expect((await run({ skills: [{ skill: 'ERP (SAP)', evidence: 'SAP' }, { skill: 'knife skills' }] }, { ...o, check: { dropSkills: ['ERP'] } })).resume.skills).toBe('SAP, knife skills')
  })

  test('their own tool stays when the longer name for it is rejected, or nothing checked it', async () => {
    const list = [{ skill: 'EHR (Epic)', evidence: 'Epic' }, { skill: 'triage' }]
    const o = { upload: { skills: 'Epic, triage, phlebotomy' }, posting: 'EHR experience, Epic preferred. Triage.' }
    expect((await run({ skills: list }, { ...o, check: { dropSkills: ['EHR (Epic)'] } })).resume.skills).toBe('Epic, triage')
    expect((await run({ skills: list }, { ...o, check: new Error('timed out') })).resume.skills).toBe('Epic, triage')
  })

  test('an acronym the posting spells out keeps both forms', async () => {
    expect(await skills([{ skill: 'Emergency Severity Index (ESI) triage', evidence: 'ESI triage' }, { skill: 'Epic' }], 'ESI triage, Epic', 'Uses the Emergency Severity Index (ESI) at triage.'))
      .toBe('Emergency Severity Index (ESI) triage, Epic')
  })

  test('a lowercase list has no capital left over from its first item', async () => {
    expect(await skills([{ skill: 'cash handling' }, { skill: 'Staff scheduling' }, { skill: 'cycle counts' }], 'Staff scheduling, cash handling, cycle counts, safety checks', 'Our staff handle cash and cycle counts.'))
      .toBe('cash handling, staff scheduling, cycle counts')
  })
})

describe('how many bullets are kept (R7, #653)', () => {
  const jobs = (...n: number[]) => n.map((k, j) => ({ ...COOK, bullets: Array.from({ length: k }, (_, i) => `Cooked dish ${j} ${i}`) }))

  const years = (from: number, ...n: number[]) => jobs(...n).map((j, i) => ({ ...j, dates: `Jan ${from - i * 2} – Dec ${from - i * 2 + 1}` }))
  const long = (jobsOf: ReturnType<typeof jobs>) => jobsOf.map((j) => ({ ...j, bullets: j.bullets.map((b) => `${b} ${'for the evening menu '.repeat(8)}`.trim()) }))

  test('one page under five years of work or on request, two at most (R14)', () => {
    expect(pageLimit(years(2024, 3, 3))).toBe(1)
    expect(pageLimit(years(2024, 3, 3, 3))).toBe(2)
    expect(pageLimit(years(2024, 3, 3, 3), true)).toBe(1)
    expect(pageLimit([{ dates: '' }])).toBe(2)
  })

  test('a draft that overruns its pages loses bullets from the oldest jobs first', async () => {
    const experience = long(years(2024, 24, 24, 24))
    const { resume } = await run({}, { upload: { experience } })
    const kept = resume.experience.map((e) => e.bullets.length)
    expect(resumePages(resume)).toBe(2)
    expect(kept[0]).toBeGreaterThan(kept[2])
  })

  test('rank 3 bullets go only when that saves the page, and every job keeps one', async () => {
    const draft = (n: number) => ({ experience: long(years(2024, n, n, 4)).map((j) => ({ bullets: j.bullets.map((text, i) => ({ text, from: [i], rank: i > 0 ? 3 : 1 })) })) })
    const count = async (n: number) => (await run(draft(n), { upload: { experience: long(years(2024, n, n, 4)) } })).resume
    const near = await count(13)
    expect(resumePages(near)).toBe(1)
    expect(near.experience.every((e) => e.bullets.length)).toBe(true)
    expect((await count(5)).experience.map((e) => e.bullets.length)).toEqual([5, 5, 4])

    const jobs = long(years(2024, 13, 13, 4))
    jobs[2].bullets[3] = 'Cut food waste 20%'
    const { resume } = await run({ experience: jobs.map((j) => ({ bullets: j.bullets.map((text, i) => ({ text, from: [i], rank: i > 0 ? 3 : 1 })) })) }, { upload: { experience: jobs } })
    expect(resume.experience[2].bullets).toContain('Cut food waste 20%')
  })

  test('what the posting asks for goes last, wherever it sits, and nothing goes while the page has room', async () => {
    const upload = { experience: long(years(2024, 24, 10)) }
    const draft = (n: number) => ({ experience: upload.experience.map((j) => ({ bullets: j.bullets.map((text, i) => ({ text, from: [i], rank: i >= n ? 1 : 2 })) })) })
    const { resume } = await run(draft(5), { upload })
    expect(resumePages(resume)).toBe(1)
    const cut = upload.experience.map((j, i) => j.bullets.filter((b) => !resume.experience[i].bullets.includes(b)))
    expect(cut.flat().length).toBeGreaterThan(0)
    cut.forEach((list, i) => expect(upload.experience[i].bullets.slice(0, 5)).toEqual(expect.arrayContaining(list)))
    expect(resumePages({ ...resume, experience: resume.experience.map((e, i) => (i ? e : { ...e, bullets: [...e.bullets, cut.flat()[0]] })) })).toBe(2)
  })

  test('on one page the headings inside a job go before its bullets', async () => {
    const draft = (n: number, each: number) => { const experience = long(years(2024, n)); return run({ experience: experience.map((j) => ({ bullets: j.bullets.map((text, i) => ({ text, from: [i], ...(i % each ? {} : { heading: `Duty ${i}` }) })) })) }, { upload: { experience } }) }
    expect((await draft(9, 3)).resume.experience[0].groups).toHaveLength(3)
    expect((await draft(30, 3)).resume.experience[0].groups).toBeUndefined()
  })

  test('a rank outside 1 to 3 never keeps a bullet from being cut', async () => {
    const experience = long(years(2024, 40))
    for (const rank of [0, 0.5, 1.5, 9]) {
      const { resume } = await run({ experience: experience.map((j) => ({ bullets: j.bullets.map((text, i) => ({ text, from: [i], rank })) })) }, { upload: { experience } })
      expect(resumePages(resume), String(rank)).toBe(1)
      expect(resumePages({ ...resume, experience: [{ ...resume.experience[0], bullets: [...resume.experience[0].bullets, experience[0].bullets[39]] }] }), String(rank)).toBe(2)
    }
  })

  test('on a crowded page the last bullet a job keeps is its strongest', async () => {
    const y = new Date().getFullYear()
    const ranks = [2, 3, 1]
    for (const newest of [6, 7]) {
      const experience = jobs(newest, 3, 3, 3, 3).map((j, i) => ({ ...j, dates: i ? `Jan ${y - 1 - i} – Nov ${y - 1 - i}` : `Jan ${y - 1} – Present`, bullets: j.bullets.map((b) => `${b} ${'for the evening menu '.repeat(6)}`.trim()) }))
      const upload = { experience, skills: 'Excel, Word', certifications: Array.from({ length: 8 }, (_, i) => `Kitchen certificate ${i}`), otherSections: [{ heading: 'Volunteer', lines: ['Soup kitchen on weekends', 'Food bank driver'] }] }
      const { resume } = await run({ summary: 'Cook.', experience: experience.map((j) => ({ bullets: j.bullets.map((text, i) => ({ text, from: [i], rank: ranks[i % 3] })) })) }, { upload, input: { compact: true } })
      const kept = resume.experience.map((e, j) => experience[j].bullets.flatMap((b, i) => (e.bullets.includes(b) ? [ranks[i % 3]] : [])))
      expect(kept.flat().length, JSON.stringify(kept)).toBeLessThan(newest + 12)
      for (const k of kept) expect(!k.length || k.includes(1), JSON.stringify(kept)).toBe(true)
    }
  })

  test('certificates that fill the page by themselves never cost a resume its bullets', async () => {
    const experience = jobs(6, 6, 6, 6, 6).map((j, i) => ({ ...j, dates: `Jan ${2024 - i * 2} – Dec ${2025 - i * 2}` }))
    const upload = { experience, certifications: Array.from({ length: 50 }, (_, i) => `Kitchen certificate ${i}`) }
    const { resume } = await run({ experience: experience.map((j) => ({ bullets: j.bullets.map((text, i) => ({ text, from: [i], rank: 1 + (i % 3) })) })) }, { upload, input: { compact: true } })
    expect(resumePages(resume)).toBe(2)
    expect(resume.experience.map((e) => e.bullets.length)).toEqual([6, 6, 6, 6, 6])
  })

  test('the pages are counted on what will print: tool ties, their own summary, and headings only where they show', async () => {
    const experience = years(2024, 9)
    const draft = { summary: '', skills: [{ skill: 'Excel' }], experience: experience.map((j) => ({ bullets: j.bullets.map((text, i) => ({ text, from: [i], ...(i % 3 ? {} : { heading: `Duty ${i}` }) })) })) }
    const measured = async (o: Run) => {
      const seen: TailoredResume[] = []
      await run(draft, { ...o, upload: { experience, skills: 'Excel' }, pages: (r) => { seen.push(r as TailoredResume); return 1 } })
      return seen[0]
    }
    const shown = await measured({ ties: [{ skill: 'Spreadsheets', via: 'Excel', points: 5 }] })
    expect(shown.skills).toMatch(/^Excel, .*Spreadsheets/)
    expect(shown.experience[0].groups).toHaveLength(3)
    const bare: TailoredResume[] = []
    await run(draft, { ties: [{ skill: 'Spreadsheets', via: 'Excel', points: 5 }], upload: { experience }, pages: (r) => { bare.push(r as TailoredResume); return 1 } })
    expect(bare[0].skills).toBeFalsy()
    for (const input of [{ ownDesign: true }, { mayHide: false }]) expect((await measured({ input })).experience[0].groups).toBeUndefined()
    const previous = { ...resumeOf({ experience, skills: 'Excel' }), summary: 'Cook on nights.', hasEdits: true } as unknown as TailoredResume
    expect((await measured({ input: { previous, compact: true, includeSummary: false } })).summary).toBe('Cook on nights.')
  })

  test('a cut bullet that still fits comes back in its own place', async () => {
    const experience = years(2024, 12, 12).map((j) => ({ ...j, bullets: j.bullets.map((b, i) => (i % 2 ? b : `${b} ${'for the evening menu '.repeat(24)}`.trim())) }))
    const { resume } = await run({}, { upload: { experience } })
    const cut = experience.flatMap((j, i) => j.bullets.filter((b) => !resume.experience[i].bullets.includes(b)).map((b) => ({ i, b })))
    expect(cut.length).toBeGreaterThan(0)
    for (const { i, b } of cut) expect(resumePages({ ...resume, experience: resume.experience.map((e, n) => (n === i ? { ...e, bullets: [...e.bullets, b] } : e)) })).toBe(2)
    resume.experience.forEach((e, i) => expect(e.bullets).toEqual(experience[i].bullets.filter((b) => e.bullets.includes(b))))
  })

  test('a job from the last five years keeps three bullets, an old one gives way', async () => {
    const y = new Date().getFullYear()
    const experience = long(long(long(jobs(16, 8, 8)))).map((j, i) => ({ ...j, dates: [`Jan ${y - 1} – Present`, `Jan ${y - 2} – Dec ${y - 2}`, `Jan ${y - 8} – Dec ${y - 8}`][i] }))
    const { resume } = await run({ experience: experience.map((j) => ({ bullets: same(j.bullets) })) }, { upload: { experience } })
    expect(resumePages(resume)).toBe(1)
    expect(resume.experience[1].bullets.length).toBeGreaterThanOrEqual(3)
    expect(resume.experience[2].bullets.length).toBeLessThan(3)
  })

  test('a bullet split past the count their resume has goes back together', async () => {
    const { resume } = await run({ experience: [{ bullets: [...same(BULLETS), { text: 'Ordered the sauce base', from: [1] }].sort((x, y) => (x as { from: number[] }).from[0] - (y as { from: number[] }).from[0]) }] })
    expect(resume.experience[0].bullets).toEqual([BULLETS[0], `${BULLETS[1]}; ordered the sauce base`, BULLETS[2], BULLETS[3]])
  })

  test('headings print only over a long job, and one foreign word never costs a job all its headings', async () => {
    const upload = { experience: jobs(6) }
    const under = (heads: Record<number, string>) => [{ bullets: upload.experience[0].bullets.map((text, i) => ({ text, from: [i], ...(heads[i] && { heading: heads[i] }) })) }] as never
    const groups = async (heads: Record<number, string>, posting?: string) => (await run({ experience: under(heads) }, { upload, posting })).resume.experience[0].groups
    expect(await groups({ 0: 'Grill', 3: 'Prep' })).toEqual([{ heading: 'Grill', at: 0 }, { heading: 'Prep', at: 3 }])
    expect(await groups({ 3: 'Prep' })).toBeUndefined()
    expect(await groups({ 0: 'Grill', 3: 'Prep and HACCP' }, 'Runs our HACCP plan.')).toEqual([{ heading: 'Grill', at: 0 }, { heading: 'Prep', at: 3 }])
  })

  describe('a long job with lopsided headings is sorted again by the check (R22, #557)', () => {
    const upload = { experience: jobs(12) }
    const own = upload.experience[0].bullets
    const draft = (sizes: number[]) => {
      const heads = new Map(sizes.map((_, k) => [sizes.slice(0, k).reduce((n, x) => n + x, 0), `Duty ${'ABCDEF'[k]}`]))
      return { experience: [{ bullets: own.map((text, i) => ({ text, from: [i], ...(heads.has(i) && { heading: heads.get(i) }) })) }] as never }
    }
    const sorted = (parts: number[][]) => ({ groups: parts.map((lines, k) => ({ job: 0, heading: `Sorted ${'ABCDEF'[k]}:`, lines: lines.map((n) => `e0b${n}`) })) })
    const good = [[0, 1, 7], [2, 3, 4, 5], [6, 8, 9, 10, 11]]

    test('the check is asked only when a job breaks the sizes', async () => {
      for (const [sizes, asked] of [[[8, 4], true], [[6, 3, 3], true], [[1, 5, 5, 1], true], [[12], true], [[4, 4, 4], false], [[2, 5, 5], false]] as const) {
        expect((await run(draft([...sizes]), { upload })).prompt.includes('SORT AGAIN')).toBe(asked)
      }
    })

    test('its order and headings are used, with every bullet kept', async () => {
      const [job] = (await run(draft([8, 4]), { upload, check: sorted(good) })).resume.experience
      expect(job.bullets).toEqual(good.flat().map((n) => own[n]))
      expect(job.groups).toEqual([{ heading: 'Sorted A', at: 0 }, { heading: 'Sorted B', at: 3 }, { heading: 'Sorted C', at: 7 }])
    })

    test('an answer that loses, repeats or crowds bullets is ignored', async () => {
      const asWritten = (await run(draft([8, 4]), { upload })).resume.experience[0]
      for (const bad of [[[0, 1], [2, 3], [4, 5]], [[0, 1, 1], [2, 3, 4, 5], [6, 7, 8, 9, 10]], [[0, 1, 2, 3, 4, 5], [6, 7, 8], [9, 10, 11]], [[0, 1, 99], [2, 3, 4, 5], [6, 7, 8, 9, 10]]]) {
        expect((await run(draft([8, 4]), { upload, check: sorted(bad) })).resume.experience[0]).toEqual(asWritten)
      }
    })

    test("a heading the resume doesn't back comes out before the sizes are counted, and can't come back", async () => {
      const heads: Record<number, string> = { 0: 'HACCP', 2: 'Grill', 7: 'Stock' }
      const written = { experience: [{ bullets: own.map((text, i) => ({ text, from: [i], ...(heads[i] && { heading: heads[i] }) })) }] as never }
      const check = { groups: [{ job: 0, heading: 'HACCP', lines: ['e0b0', 'e0b1', 'e0b2', 'e0b3'] }, { job: 0, heading: 'Grill', lines: ['e0b4', 'e0b5', 'e0b6', 'e0b7'] }, { job: 0, heading: 'Stock', lines: ['e0b8', 'e0b9', 'e0b10', 'e0b11'] }] }
      const { prompt, resume } = await run(written, { upload, posting: 'Runs our HACCP plan.', check })
      expect(prompt).toContain('SORT AGAIN')
      expect(resume.experience[0].groups!.map((g) => g.heading)).toEqual(['Grill', 'Stock'])
    })

    test('an answer with the same heading twice, or one too short or too long, is ignored', async () => {
      const asWritten = (await run(draft([8, 4]), { upload })).resume.experience[0]
      for (const names of [['Kitchen work', 'Kitchen work', 'Stock counts'], ['Work', 'Grill line', 'Stock counts'], ['Grill and prep and closing nightly', 'Grill line', 'Stock counts']]) {
        const check = { groups: sorted(good).groups.map((g, k) => ({ ...g, heading: names[k] })) }
        expect((await run(draft([8, 4]), { upload, check })).resume.experience[0]).toEqual(asWritten)
      }
    })

    test('a good sort is kept when one heading has a comma', async () => {
      const check = { groups: sorted(good).groups.map((g, k) => ({ ...g, heading: ['Grill, prep and closing', 'Grill line', 'Stock counts'][k] })) }
      expect((await run(draft([8, 4]), { upload, check })).resume.experience[0].groups).toHaveLength(3)
    })

    test('bullets the check brings back go where there is room, sorted or not', async () => {
      const upload = { experience: jobs(14) }
      const [job] = upload.experience
      const heads: Record<number, string> = { 0: 'Duty one', 3: 'Duty two', 6: 'Duty three' }
      const lopsided: Record<number, string> = { 0: 'Duty one', 8: 'Duty two' }
      const restore = [11, 12, 13].map((n) => ({ line: `e0x${n}`, text: job.bullets[n] }))
      for (const [at, groups] of [[heads, []], [lopsided, sorted([[0, 1, 2], [3, 4, 5], [6, 7, 8, 9, 10]]).groups]] as const) {
        const written = { experience: [{ bullets: job.bullets.slice(0, 11).map((text, i) => ({ text, from: [i], ...(at[i] && { heading: at[i] }) })) }] as never }
        const [out] = (await run(written, { upload, check: { groups, restore } })).resume.experience
        const starts = out.groups!.map((g) => g.at)
        expect([...out.bullets].sort()).toEqual([...job.bullets].sort())
        expect(starts).toHaveLength(3)
        expect(Math.max(...starts.map((s, k) => (starts[k + 1] ?? out.bullets.length) - s))).toBeLessThanOrEqual(5)
      }
    })

    test('two lines from one bullet join before the sort can part them', async () => {
      const lines = own.map((text, i) => ({ text, from: [i], ...((i === 0 || i === 8) && { heading: i ? 'Duty two' : 'Duty one' }) }))
      lines.splice(1, 0, { text: 'Logged waste', from: [0] })
      const { prompt, resume } = await run({ experience: [{ bullets: lines }] as never }, { upload, check: sorted(good) })
      expect(prompt).toContain(`e0b0: ${own[0]}; logged waste`)
      expect(resume.experience[0].bullets).toEqual(good.flat().map((n) => (n ? own[n] : `${own[0]}; logged waste`)))
    })

    test('a joined line never shifts what the check is asked to fix onto another line', async () => {
      const lines = own.map((text, i) => ({ text: i === 5 ? 'Counted 99 items' : text, from: [i], ...((i === 0 || i === 8) && { heading: i ? 'Duty two' : 'Duty one' }) }))
      lines.splice(1, 0, { text: 'Logged waste', from: [0] })
      const { prompt } = await run({ experience: [{ bullets: lines }] as never }, { upload })
      const id = /(e0b\d+): Counted 99 items/.exec(prompt)![1]
      expect(prompt.split('ALSO FIX')[1]).toContain(`${id}: has a figure`)
    })

    const thirds = (heads: string[]) => ({ experience: [{ bullets: own.map((text, i) => ({ text, from: [i], ...(i % 4 === 0 && { heading: heads[i / 4] }) })) }] as never })
    const headsOf = (r: { resume: TailoredResume }) => r.resume.experience[0].groups?.map((g) => g.heading)

    test('a heading is never renamed to one the job already has', async () => {
      const renamed = async (heads: string[], fix: object) => headsOf(await run(thirds(heads), { upload, check: { fixes: [fix] } }))
      expect(await renamed(['Duty', 'Prep work', 'Stock counts'], { line: 'e0b0h', was: 'Duty', now: 'Prep work' })).toEqual(['Duty', 'Prep work', 'Stock counts'])
    })

    test('a heading the check calls false never prints, even when its new name is taken', async () => {
      const { resume } = await run(thirds(['Led kitchen team', 'Kitchen work', 'Stock counts']), { upload, check: { fixes: [{ line: 'e0b0h', was: 'Led kitchen team', now: 'Kitchen work' }] } })
      expect(headsOf({ resume })).toEqual(['Kitchen work', 'Stock counts'])
    })

    test('a heading fix that changes nothing, or lands on both places it is used, keeps the headings', async () => {
      const same = await run(thirds(['Grill line', 'Prep work', 'Stock counts']), { upload, check: { fixes: [{ line: 'e0b4h', was: 'Prep work', now: 'prep work' }] } })
      expect(headsOf(same)).toEqual(['Grill line', 'Prep work', 'Stock counts'])
      const twice = ['e0b0h', 'e0b8h'].map((line) => ({ line, was: 'Led kitchen team', now: 'Kitchen work' }))
      const both = await run(thirds(['Led kitchen team', 'Prep work', 'Led kitchen team']), { upload, check: { fixes: twice } })
      expect(headsOf(both)).toEqual(['Kitchen work', 'Prep work', 'Kitchen work'])
      const second = await run(thirds(['Led kitchen team', 'Prep work', 'Led kitchen team']), { upload, check: { fixes: [twice[0], { ...twice[1], was: 'misquoted' }] } })
      expect(headsOf(second)).toEqual(['Kitchen work', 'Prep work', 'Kitchen work'])
    })

    test('a sort that reuses a heading the same reply calls false prints the new name', async () => {
      const lines = own.map((text, i) => ({ text, from: [i], ...((i === 0 || i === 8) && { heading: i ? 'Prep work' : 'Led kitchen team' }) }))
      for (const old of ['Led kitchen team', 'Led Kitchen Team']) {
        const groups = [old, 'Prep work', 'Stock counts'].map((heading, k) => ({ job: 0, heading, lines: [0, 1, 2, 3].map((n) => `e0b${k * 4 + n}`) }))
        const out = await run({ experience: [{ bullets: lines }] as never }, { upload, check: { fixes: [{ line: 'e0b0h', was: 'Led kitchen team', now: 'Kitchen work' }], groups } })
        expect(headsOf(out)).toEqual(['Kitchen work', 'Prep work', 'Stock counts'])
      }
    })

    test('a heading used twice in one job is sorted again', async () => {
      expect((await run(thirds(['Grill line', 'Stock counts', 'Grill line']), { upload })).prompt).toContain('SORT AGAIN')
    })

    test("the job's first bullet, brought back, goes where there is room too", async () => {
      const written = { experience: [{ bullets: own.slice(1).map((text, i) => ({ text, from: [i + 1], ...([0, 3, 6].includes(i) && { heading: `Duty ${'one two three'.split(' ')[i / 3]}` }) })) }] as never }
      const [job] = (await run(written, { upload, check: { restore: [{ line: 'e0x0', text: own[0] }] } })).resume.experience
      const starts = job.groups!.map((g) => g.at)
      expect(job.bullets).toContain(own[0])
      expect(starts.map((s, k) => (starts[k + 1] ?? 12) - s).sort()).toEqual([3, 4, 5])
    })

    test('with no headings to print, a bullet comes back in its own place', async () => {
      const written = { experience: [{ bullets: own.filter((_, i) => i !== 4).map((text, k) => ({ text, from: [k < 4 ? k : k + 1], ...(k % 4 === 0 && { heading: `Duty ${k}` }) })) }] as never }
      for (const input of [{ mayHide: false }, { ownDesign: true }]) {
        expect((await run(written, { upload, input, check: { restore: [{ line: 'e0x4', text: own[4] }] } })).resume.experience[0].bullets).toEqual(own)
      }
    })

    test('a job of seven with six under one heading prints none', async () => {
      const short = { experience: jobs(7) }
      const written = { experience: [{ bullets: short.experience[0].bullets.map((text, i) => ({ text, from: [i], ...(i < 2 && { heading: `Duty ${i}` }) })) }] as never }
      expect(headsOf(await run(written, { upload: short }))).toBeUndefined()
    })

    test('a heading fix that misquotes it leaves the heading alone', async () => {
      const heads: Record<number, string> = { 0: 'Grill line', 3: 'Prep work', 7: 'Stock' }
      const written = { experience: [{ bullets: own.map((text, i) => ({ text, from: [i], ...(heads[i] && { heading: heads[i] }) })) }] as never }
      const { resume } = await run(written, { upload, check: { fixes: [{ line: 'e0b7h', was: 'Stock control', now: 'Stock counts' }] } })
      expect(resume.experience[0].groups!.map((g) => g.heading)).toEqual(['Grill line', 'Prep work', 'Stock'])
    })

    test("a resume they edited, and one that prints no headings, aren't touched", async () => {
      const long = { experience: [{ bullets: own.map((text, i) => ({ text, from: [i], ...(i % 4 === 0 && { heading: `Stock${i}` }) })) }] as never }
      for (const input of [{ mayHide: false }, { ownDesign: true }]) expect((await run(long, { upload, input })).prompt).not.toMatch(/SORT AGAIN|has to name/)
      expect((await run(draft([8, 4]), { upload, input: { mayHide: false } })).prompt).not.toContain('SORT AGAIN')
      expect((await run(draft([8, 4]), { upload, input: { previous: { ...resumeOf(upload), hasEdits: true } as never } })).prompt).not.toContain('SORT AGAIN')
    })
  })

  test('a semicolon the writer added and a heading of one word or six go to the check, their own semicolon does not (R16, R22, #557)', async () => {
    const mine = 'Closed the line; logged waste'
    const upload = { experience: [{ ...COOK, bullets: [...BULLETS.slice(0, 2), mine, 'Ordered stock', 'Ran expo', 'Set the rota'] }] }
    const text = ['Ran the grill; trained cooks', BULLETS[1], mine, 'Ordered stock', 'Ran expo', 'Set the rota']
    const heads: Record<number, string> = { 0: 'Results', 2: 'Grill, prep and closing the whole kitchen', 4: 'Stock' }
    const { prompt } = await run({ experience: [{ bullets: text.map((t, i) => ({ text: t, from: [i], ...(heads[i] && { heading: heads[i] }) })) }] as never }, { upload })
    const asks = prompt.split('ALSO FIX')[1]
    expect(asks).toMatch(/e0b0: joins two points/)
    expect(asks).toMatch(/e0b2h: has to name/)
    expect(asks).toMatch(/e0b4h: has to name/)
    expect(asks).not.toMatch(/e0b2: |e0b0h: /)
  })

  test('a reply with no bullets at all is refused', async () => {
    await expect(run({ experience: [] })).rejects.toThrow('AI returned incomplete response')
  })

  test('a recent job with no lines, and projects the reply left out, keep their own bullets', async () => {
    const projects = [{ name: 'Menu app', tech: '', dates: '', bullets: ['Built a menu app', 'Shared it with 4 cooks'] }] as unknown as ParsedResume['projects']
    const { resume } = await run({ experience: [{ bullets: same(BULLETS) }, { bullets: [] }] }, { upload: { experience: [{ ...COOK, bullets: BULLETS }, { ...COOK, bullets: BULLETS }], projects } })
    expect(resume.experience[1].bullets).toEqual(BULLETS)
    expect(resume.projects![0].bullets).toEqual(['Built a menu app', 'Shared it with 4 cooks'])
  })

  test('a job the reply forgot keeps its bullets unless it ended over ten years ago', async () => {
    const now = new Date().getFullYear()
    const job = (from: number, to: number) => ({ ...COOK, dates: `Jan ${from} – Dec ${to}`, bullets: BULLETS })
    const experience = [job(now - 3, now - 1), job(now - 6, now - 4), job(now - 9, now - 7), job(now - 20, now - 14)]
    const { resume } = await run({ experience: [{ bullets: same(BULLETS) }, { bullets: same(BULLETS) }] }, { upload: { experience } })
    expect(resume.experience.map((e) => e.bullets.length)).toEqual([4, 4, 4, 0])
  })

  test('a section left off goes back where it was', async () => {
    const otherSections = [{ heading: 'AWARDS', lines: ['Best grill cook 2021'] }, { heading: 'LANGUAGES', lines: ['Spanish'] }]
    const upload = { otherSections, skills: 'grill', sectionOrder: ['summary', 'other', 'experience', 'other', 'skills'] } as Partial<ParsedResume>
    const { resume } = await run({ summary: 'Cook.', cut: ['x0', 'x1'], skills: [{ skill: 'grill' }] }, { upload })
    expect(resume.otherSections).toEqual([])
    expect(chosenOrder(resume)).toEqual({ sectionOrder: ['summary', 'other', 'experience', 'other', 'skills'], headings: ['AWARDS', 'LANGUAGES'] })
  })

  test('names, dates and sections the model has no say in stay theirs', async () => {
    const otherSections = [{ heading: 'AWARDS', lines: ['Best grill cook 2021'] }]
    const { resume } = await run({ name: 'Someone Else', otherSections: [{ heading: 'AWARDS', lines: ['Nobel Prize'] }], experience: [{ title: 'Head Chef', bullets: same(BULLETS) }] } as never, { upload: { otherSections } })
    expect(resume.name).toBe('Ana Ruiz')
    expect(resume.otherSections).toEqual(otherSections)
    expect(resume.experience[0]).toMatchObject(COOK)
  })
})

describe('the headline', () => {
  const headline = async (own: string | undefined, written?: string) => (await run({ headline: written }, { upload: { headline: own }, posting: 'Grill cook' })).resume.headline

  test("a short one is used; a missing or long one keeps the resume's; no headline gets none", async () => {
    expect(await headline('Line Cook', 'Line Cook, Grill')).toBe('Line Cook, Grill')
    expect(await headline('Line Cook')).toBe('Line Cook')
    expect(await headline('Line Cook', 'A line cook who does a great many different things for you')).toBe('Line Cook')
    expect(await headline(undefined, 'Grill Cook')).toBeUndefined()
    expect(await headline('', 'Grill Cook')).toBe('')
  })
})

describe('sections moved up (R16, #653)', () => {
  const r = resumeOf({ certifications: ['EPA 608'], otherSections: [{ heading: 'Clinical Rotations', lines: ['ICU'] }, { heading: 'Awards', lines: ['A'] }], sectionOrder: ['summary', 'experience', 'certifications', 'other', 'skills', 'other'] })

  test('certifications or a named section go right after the summary, the rest keep their order', () => {
    expect(movedUp(r, ['Certifications']).sectionOrder).toEqual(['summary', 'certifications', 'experience', 'other', 'skills', 'other'])
    const up = movedUp(r, ['clinical rotations'])
    expect(up.sectionOrder).toEqual(['summary', 'other', 'experience', 'certifications', 'skills', 'other'])
    expect(up.otherSections!.map((o) => o.heading)).toEqual(['Clinical Rotations', 'Awards'])
    expect(movedUp(r, ['Awards']).otherSections!.map((o) => o.heading)).toEqual(['Awards', 'Clinical Rotations'])
  })

  test('nothing named, or a section the resume lacks, changes nothing', () => {
    for (const headings of [undefined, [], ['Publications'], 'Awards']) expect(movedUp(r, headings)).toEqual({})
  })
})

describe('Regenerate after edits', () => {
  const mine = [...BULLETS.slice(0, 3), 'Built the weekly prep sheet for HACCP checks']
  const parsed = resumeOf({ skills: 'grill', certifications: ['ServSafe'], otherSections: [{ heading: 'Talks', lines: ['Spoke at a meetup'] }, { heading: 'Awards', lines: ['Best cook'] }], sectionOrder: ['summary', 'experience', 'education', 'certifications', 'skills', 'other', 'other'] })
  const previous = {
    ...parsed, summary: 'Grill cook.', certifications: undefined, experience: [{ ...COOK, bullets: mine }],
    otherSections: [...parsed.otherSections!].reverse(), sectionOrder: ['other', 'skills', 'summary', 'experience', 'education', 'other'],
    deletedSections: [{ key: 'certifications', index: 4, certifications: ['Deleted cert text'] }],
    editedAt: '2026-11-12T00:00:00Z', atsScore: 74, atsScoreBefore: 61,
  } as unknown as TailoredResume
  const input = { previous } as Partial<TailorInput<ParsedResume>>

  test('keeps the order, extra sections included, and what was deleted', async () => {
    const { resume } = await run({ experience: [{ bullets: same(mine) }], moveUp: ['Awards'] }, { upload: parsed, input })
    expect(resume.sectionOrder).toEqual(previous.sectionOrder)
    expect(resume.otherSections).toEqual(previous.otherSections)
    expect(resume.deletedSections).toEqual(previous.deletedSections)
    expect(resume.certifications).toBeUndefined()
    expect(resume.hasEdits).toBe(true)
  })

  test("a bullet they typed stays, its posting terms included, and one they deleted doesn't come back", async () => {
    const o = { upload: parsed, input, posting: 'Kitchen follows HACCP.' }
    expect((await run({ experience: [{ bullets: same(mine) }] }, o)).resume.experience[0].bullets).toEqual(mine)
    expect((await run({ experience: [{ bullets: [...same(mine), { text: BULLETS[3], from: [] }] }] }, o)).resume.experience[0].bullets).toEqual(mine)
  })

  test('a typed bullet the reply dropped or merged away stays where they put it', async () => {
    const { resume } = await run({ experience: [{ bullets: [{ text: 'Ran the grill', from: [0] }, { text: 'Ran it on weekends', from: [0] }, { text: 'Prepped sauces', from: [1] }, { text: 'Closed the line', from: [2] }] }] }, { upload: parsed, input })
    expect(resume.experience[0].bullets).toHaveLength(4)
    expect(resume.experience[0].bullets[3]).toBe(mine[3])
  })

  test("their headings stay over their own bullets, whatever the reply names or moves, and a heading they removed doesn't come back", async () => {
    const eight = [...mine, 'Ordered stock on Mondays', 'Counted stock on Fridays', 'Wrote the prep list', 'Set up the pass']
    const groups = [{ heading: 'My kitchen', at: 0 }, { heading: 'My stock', at: 4 }]
    const lines = eight.map((text, i) => ({ text, from: [i], ...(i === 0 && { heading: 'Prep' }), ...(i === 5 && { heading: 'Cleaning' }) }))
    const again = async (g: typeof groups | undefined, bullets = lines) => (await run({ experience: [{ bullets }] }, { upload: { ...parsed, experience: [{ ...COOK, bullets: [...BULLETS, ...BULLETS] }] }, input: { previous: { ...previous, experience: [{ ...COOK, bullets: eight, ...(g && { groups: g }) }] } } as never })).resume.experience[0]
    expect(await again(groups)).toMatchObject({ bullets: eight, groups })
    expect(await again(groups, [...lines].reverse())).toMatchObject({ bullets: eight, groups })
    expect((await again(undefined)).groups).toBeUndefined()
  })

  test('the prompt has their version, not the deleted section, the old scores or the change list', () => {
    const prompt = buildPrompt({ job: { title: 'Cook', company: 'Acme', description: 'Cook' }, resumeText: `Ana Ruiz\n${BULLETS.join('\n')}`, upload: parsed, previous: { ...previous, changes: { mentions: ['Kubernetes'] }, toolTies: [{ skill: 'Postgres' }] } as unknown as TailoredResume })
    expect(prompt).toContain('THE LAST VERSION YOU WROTE')
    expect(prompt).toContain('Built the weekly prep sheet')
    for (const gone of [BULLETS[3], 'Deleted cert text', 'deletedSections', 'atsScore', 'Kubernetes', 'toolTies']) expect(prompt).not.toContain(gone)
  })
})

describe('the score', () => {
  const upload = resumeOf({ experience: [{ ...COOK, title: 'Engineer', company: 'Northwind', bullets: ['Built the billing service in TypeScript'] }] })

  test('before equals after when the wording added no keyword, gap list aside (#228)', async () => {
    const { resume } = await run({}, { upload, match: { tier1Covered: ['TypeScript', 'Postgres'], tier1Missing: ['Kubernetes'] } })
    expect(resume.atsGaps).toContain('Kubernetes')
    expect(resume.atsScoreBefore).toBe(resume.atsScore)
  })

  test('before drops by what the wording added', async () => {
    const { resume } = await run({ experience: [{ bullets: [{ text: 'Built the billing and payment systems in TypeScript', from: [0] }] }] }, { upload, match: { tier1Covered: ['TypeScript', 'Payment systems'], tier1Missing: ['Kubernetes'] } })
    // 70 * 2/3 + 30 = 77 after; word match says the original had one of the two, 24 points less (#228).
    expect(resume.atsScore).toBe(77)
    expect(resume.atsScoreBefore).toBe(53)
  })

  test('a match call that fails or finds nothing leaves the score out, not the resume', async () => {
    const input = { job: { title: 'Cook', company: 'Acme', description: 'Cook' }, resumeText: '', upload: resumeOf() }
    expect(await matchKeywords(input, async () => { throw new Error('529') })).toBeUndefined()
    expect(await matchKeywords(input, async () => '{"tier1Covered": []}')).toBeUndefined()
    expect((await run({})).resume).not.toHaveProperty('atsScore')
  })
})

describe('what an early career and a long one print (R14, R16, #653)', () => {
  test('unpaid work close to the job goes right after the jobs, never under a second Experience heading', () => {
    const r = ordered({ ...resumeOf({ sectionOrder: ['summary', 'experience', 'education', 'other', 'other'], otherSections: [{ heading: 'Hobbies', lines: ['Chess'] }, { heading: 'EXPERIENCE', lines: ['Mileage desk, volunteer'] }] }) } as never, [], ['Experience'])
    expect(r.sectionOrder).toEqual(['summary', 'experience', 'other', 'education', 'other'])
    expect(r.otherSections!.map((o) => o.heading)).toEqual(['Additional Experience', 'Hobbies'])
    expect(ordered(resumeOf() as never, [], ['Volunteer'])).toEqual({})
    expect(ordered(resumeOf({ skills: 'DNS, DHCP' }) as never, ['skills'], [])).toEqual({})
  })

  const wide = (n: number) => Array.from({ length: n }, (_, i) => `Cooked dish ${i} ${'for the evening menu '.repeat(8)}`.trim())
  const job = (from: number, to: number, n: number) => ({ ...COOK, dates: `Jan ${from} – Dec ${to}`, bullets: wide(n) })

  test('student jobs are not years of work, so a new graduate gets one page', async () => {
    const upload = { experience: [job(2025, 2026, 20), job(2023, 2024, 10), job(2019, 2022, 12)] }
    const pages = async (studentJobs: number[]) => printedLines((await run({ studentJobs }, { upload })).resume) / pageRoom()
    expect(await pages([])).toBeGreaterThan(1)
    expect(await pages([2])).toBeLessThanOrEqual(1)
    const senior = { experience: [job(2016, 2026, 20), job(2010, 2015, 10), job(2005, 2009, 12)] }
    expect(printedLines((await run({ studentJobs: [0, 1] }, { upload: senior })).resume)).toBeGreaterThan(pageRoom())
  })

  test('no jobs, or only student jobs, is one page', async () => {
    expect(pageLimit([])).toBe(1)
    expect(resumePages((await run({ studentJobs: [0, 1] }, { upload: { experience: [job(2024, 2026, 20), job(2018, 2023, 12)] } })).resume)).toBe(1)
  })

  test("in the applicant's own Word file nothing is left off and the skills stay one paragraph", async () => {
    const names = ['ADP', 'Excel', 'QuickBooks', 'Payroll', 'Benefits', 'Onboarding', 'Scheduling', 'Reporting']
    const upload = { experience: [job(2025, 2026, 2), job(2022, 2024, 2), job(2019, 2021, 2)], projects: [{ name: 'Menu app', bullets: ['Built it'] }], skills: names.join(', '), certifications: ['ServSafe', 'Notary'] }
    const draft = { studentJobs: [2], cut: ['c1'], cutNext: ['c0'], experience: [{ bullets: same(wide(2)) }, { bullets: same(wide(2)) }, { bullets: [] }], projects: [{ bullets: [] }], skills: names.map((skill, i) => ({ skill, category: i % 2 ? 'People' : 'Software' })) }
    const own = (await run(draft, { upload, posting: names.join(', '), input: { ownDesign: true } })).resume
    expect([...own.experience, ...own.projects!].some((e) => e.hidden)).toBe(false)
    expect(own.certifications).toEqual(['ServSafe', 'Notary'])
    expect(own.skills).not.toContain('\n')
    const ours = (await run(draft, { upload, posting: names.join(', ') })).resume
    expect(ours.experience[2].hidden).toBe(true)
    expect(ours.skills).toContain('\n')
  })

  test('a current certificate goes only when the writer names it, the posting never does, and the editor can put it back (#653)', async () => {
    const certifications = ['Food Handler Card, 2024', 'WHMIS 2015', 'Certified Payroll Professional']
    const at = (input = {}, posting = 'Payroll clerk for an office. Payroll certification preferred.') => run({ cut: ['c0', 'c2'] }, { upload: { certifications }, posting, input })
    const { resume } = await at()
    expect(resume.certifications).toEqual(['WHMIS 2015', 'Certified Payroll Professional'])
    expect(resume.deletedSections).toEqual([{ key: 'certifications', some: true, index: expect.any(Number), certifications: ['Food Handler Card, 2024'] }])
    expect(restoreSection(resume as never, 0)).toMatchObject({ certifications: ['WHMIS 2015', 'Certified Payroll Professional', 'Food Handler Card, 2024'], deletedSections: [] })
    expect((await at({ mayHide: false })).resume.certifications).toEqual(certifications)
    expect((await at({}, 'Cook. A food handler card is required.')).resume.certifications).toEqual(['Food Handler Card, 2024', 'WHMIS 2015'])
  })

  test('a current certificate is never cut just for room (#653)', async () => {
    const certifications = Array.from({ length: 6 }, (_, i) => `Barista diploma ${i}`)
    const upload = { certifications, experience: [{ ...job(2023, 2026, 0), bullets: Array.from({ length: 60 }, (_, i) => `Did a different long thing number ${i} for a team of people in the back office`) }] }
    expect((await run({}, { upload })).resume.certifications).toEqual(certifications)
    expect((await run({ cutNext: ['c0', 'c1'] }, { upload })).resume.certifications).toEqual(certifications)
  })

  test.each([['AZ Licence', 'Driver with an AZ licence needed.'], ['RN License', 'Clinic seeks an RN.'], ['Drivers License', "A valid driver's license is required."], ['Forklift certified', 'Must drive forklifts.'], ['Class B', 'Drive a truck.'],
    ["Class 1 Driver's Licence", 'Class 1 licence required'], ['CDL Class A', "Commercial driver's license (Class A) required"], ['FOODSAFE Level 1', 'Food Safe certificate required'], ['Smart Serve Ontario', 'SmartServe required'],
    ['Basic Life Support', 'BLS required'], ['PMP', 'Project Management Professional required']])('%s stays when the posting asks for it or it names nothing', async (cert, posting) => {
    expect((await run({ cut: ['c0'] }, { upload: { certifications: [cert] }, posting })).resume.certifications).toEqual([cert])
  })

  test('three ordinary words that spell an acronym ask for nothing (#653)', async () => {
    const { resume } = await run({ cut: ['c0'] }, { upload: { certifications: ['CPR/AED (2025)', 'Notary'] }, posting: 'Payroll clerk who can clear payroll reports.' })
    expect(resume.certifications).toEqual(['Notary'])
  })

  test('one certificate put back moves no section (#653)', async () => {
    const upload = { certifications: ['Food Card', 'WHMIS'], otherSections: [{ heading: 'Interests', lines: ['Chess'] }], sectionOrder: ['summary', 'experience', 'certifications', 'other'] as never }
    const { resume } = await run({ cut: ['c0', 'x0'] }, { upload, posting: 'Payroll clerk.' })
    const at = (key: string) => resume.deletedSections!.findIndex((d) => d.key === key)
    const both = restoreSection(restoreSection(resume as never, at('other')), 0)
    expect(both.sectionOrder).toEqual(['summary', 'experience', 'certifications', 'other'])
    expect(both.certifications).toEqual(['WHMIS', 'Food Card'])
    expect(both.deletedSections).toEqual([])
    const without = withSections(resume as never, shownSections(resume as never).filter((s) => s.key !== 'certifications'))
    const back = restoreSection(restoreSection(without, without.deletedSections!.findIndex((d) => d.some)), 1)
    expect(back.sectionOrder).toEqual(['summary', 'experience', 'certifications'])
    expect(back.certifications).toEqual(['Food Card', 'WHMIS'])
  })

  test("an extension that can't put one certificate back only loses the expired ones", async () => {
    const input = { mayHide: false }
    const some = { certifications: ['ServSafe', 'Notary (expired)'] }
    expect((await run({ cut: ['c0', 'c1'] }, { upload: some, input })).resume.certifications).toEqual(['ServSafe'])
    const otherSections = [{ heading: 'Talks', lines: ['Spoke at a meetup'] }, { heading: 'Awards', lines: ['Best cook'] }]
    const { resume } = await run({ cut: ['c0', 'x0'] }, { upload: { certifications: ['Food card (expired)'], otherSections, sectionOrder: ['summary', 'certifications', 'experience', 'other', 'other'] } })
    expect(resume.sectionOrder).toEqual(['summary', 'experience', 'other'])
    expect(resume.certifications).toBeUndefined()
    const mixed = ['Food card (expired), ServSafe', 'Teaching card lapsed during a career break', 'First Aid (current) and CPR (expired)', 'CPR (expired) / First Aid', 'ServSafe 2027 | Food card expired', 'RN licence lapsed while raising two children']
    expect((await run({ cut: mixed.map((_, i) => `c${i}`) }, { upload: { certifications: mixed }, input })).resume.certifications).toEqual(mixed)
    const old = ['Food card (expired 2021)', 'Notary, state of Ohio', 'CPR expired in May 2020', 'First Aid (lapsed 03/2019)']
    expect((await run({ cut: ['c0', 'c1', 'c2', 'c3'] }, { upload: { certifications: old }, input })).resume.certifications).toEqual(['Notary, state of Ohio'])
    expect((await run({ cut: ['x0'] }, { upload: { certifications: [], otherSections } })).resume.deletedSections).toEqual([{ key: 'other', index: 2, section: otherSections[0] }])
    expect(resume.deletedSections).toEqual([{ key: 'certifications', index: 1, certifications: ['Food card (expired)'] }, { key: 'other', index: 2, section: otherSections[0] }])
  })

  test("a driver's licence gives way unless the job needs one", async () => {
    const upload = { otherSections: [{ heading: 'Other', lines: ["Valid driver's license", 'Licensed electrician, 309A'] }] }
    expect((await run({ cut: ['x0b0', 'x0b1'] }, { upload })).resume.otherSections).toEqual([{ heading: 'Other', lines: ['Licensed electrician, 309A'] }])
    expect((await run({ cut: ['x0b0'] }, { upload, posting: 'Some driving between sites.' })).resume.otherSections).toEqual(upload.otherSections)
  })

  test('leave, qualifications and trade cards stay', async () => {
    const otherSections = [{ heading: 'Parental Leave', lines: ['2021 to 2023, home with two children'] }, { heading: 'Qualifications', lines: ['18th Edition Wiring Regulations'] }, { heading: 'Training', lines: ['CDL Class A', 'HAZWOPER 40-hour', 'Red Seal'] }]
    expect((await run({ cut: ['x0', 'x1', 'x2', 'x2b0', 'x2b1', 'x2b2'] }, { upload: { otherSections } })).resume.otherSections).toEqual(otherSections)
  })

  test('a ticket or a career break filed under another heading is never cut', async () => {
    const otherSections = [{ heading: 'Training', lines: ['WHMIS 2024', 'Forklift', 'Time management'] }, { heading: 'More', lines: ['Career break to raise two children, 2021 to 2023', 'Chess'] }]
    const { resume } = await run({ cut: ['x0', 'x0b0', 'x1'] }, { upload: { otherSections } })
    expect(resume.otherSections).toEqual([{ heading: 'Training', lines: ['WHMIS 2024', 'Forklift'] }, { heading: 'More', lines: ['Career break to raise two children, 2021 to 2023'] }])
  })

  test('a project keeps a bullet where it can only print', async () => {
    const upload = { projects: [{ name: 'Menu app', bullets: ['Built it'] }, { name: 'Shoe pitch', bullets: ['Pitched it', 'Drew it', 'Sold it'] }] }
    for (const input of [{ mayHide: false }, { ownDesign: true }]) {
      const { resume } = await run({ projects: [{ bullets: ['Built it'] }, { bullets: [] }] }, { upload, input })
      expect(resume.projects!.map((p) => p.bullets.length)).toEqual([1, 1])
    }
  })

  test('a skill that repeats their own one goes once the word is over its limit', async () => {
    const skills = async (bullet: string) => (await run(
      { experience: [{ bullets: [{ text: bullet, from: [0] }] }], skills: [{ skill: 'payroll' }, { skill: 'payroll tax reports' }, { skill: 'scheduling' }], summary: 'Office manager who ran payroll.' },
      { upload: { experience: [{ ...job(2020, 2026, 0), bullets: [bullet] }], skills: 'payroll, scheduling' }, posting: 'payroll', match: { tier1Covered: ['payroll'], tier1Missing: [], tier2Covered: [], tier2Missing: [] } },
    )).resume.skills
    expect(await skills('Ran payroll for 14 staff and filed payroll tax reports')).toBe('payroll, scheduling')
    expect(await skills('Filed payroll tax reports')).toBe('payroll, payroll tax reports, scheduling')
  })

  test('a career break or a licence stays when its sentence repeats a keyword', async () => {
    const bullets = ['Ran office management for 14 staff', 'Set up office management files', 'Taught office management to temps']
    const o = { upload: { experience: [{ ...job(2020, 2026, 0), bullets }] }, posting: 'office management', match: { tier1Covered: ['payroll'], tier1Missing: [], tier2Covered: ['office management'], tier2Missing: [] } }
    for (const last of ['Returning to office management after a five-year career break for family caregiving.', 'Holds an office management licence.', 'Took a sabbatical from office management to care for a parent.', 'Holds a BCom and an office management diploma.', 'Speaks French with office management clients.']) {
      expect((await run({ summary: `Office manager for 14 staff. ${last}` }, { ...o, text: `${bullets.join('\n')}\n${last}` })).resume.summary).toContain(last)
    }
    expect((await run({ summary: 'Office manager for 14 staff. Knows office management well.' }, o)).resume.summary).toBe('Office manager for 14 staff.')
  })

  test("a heading can't name a tool that only sits inside one of their words", async () => {
    const bullets = ['Calmed difficult callers', 'Served enterprise clients', 'Won back disappointed clients', 'Investigated losses', 'Filed Canadian payroll', 'Kept files']
    const heads = ['Callers and ICU care', 'ERP work', 'SAP reporting', 'TIG welding', 'Canada payroll', 'Filing']
    const { resume } = await run({ experience: [{ bullets: bullets.map((text, i) => ({ text, from: [i], heading: heads[i] })) }] }, { upload: { experience: [{ ...COOK, bullets }] }, posting: 'You need ICU, ERP, SAP and TIG. Based in Canada.' })
    expect(resume.experience[0].groups!.map((g) => g.heading).join(' ')).not.toMatch(/ICU|ERP|SAP|TIG/)
    expect(resume.experience[0].groups!.map((g) => g.heading)).toContain('Canada payroll')
  })

  test('a licence stays when the sentence after it goes', async () => {
    const o = { text: 'Holds a CDL Class A.', posting: 'Hazmat loads. You will haul Hazmat.' }
    expect((await run({ summary: 'Holds a CDL Class A. Hauled Hazmat loads.' }, o)).resume.summary).toBe('Holds a CDL Class A.')
  })

  test('a compact Regenerate of an edited resume still fits one page', async () => {
    const upload = { experience: [job(2016, 2026, 20), job(2010, 2015, 20)] }
    const previous = { ...resumeOf(upload), hasEdits: true }
    const { resume } = await run({ summary: 'Cook.' }, { upload, input: { previous, compact: true } })
    expect(tailoredResumePdf(resume).getNumberOfPages()).toBe(1)
  })

  test("a first heading that can't be used takes the next one, and the job keeps its groups", async () => {
    const bullets = Array.from({ length: 9 }, (_, i) => `Tuned MySQL queries for client ${'abcdefghi'[i]}`)
    const heads = ['SQL', 'Client support', 'Query tuning']
    const { resume } = await run({ experience: [{ bullets: bullets.map((text, i) => ({ text, from: [i], heading: heads[Math.floor(i / 3)] })) }] }, { upload: { experience: [{ ...COOK, bullets }] }, posting: 'You will write SQL. SQL skills required.' })
    expect(resume.experience[0].groups).toEqual([{ heading: 'Client support', at: 0 }, { heading: 'Query tuning', at: 6 }])
  })

  test("a summary isn't cut in half at an abbreviation", async () => {
    const summary = async (s: string) => (await run({ summary: s })).resume.summary
    expect(await summary("Cook at St. Luke's Hospital with a 30-bed unit. Holds ServSafe.")).toBe('Holds ServSafe.')
    expect(await summary('Buyer at Harbor Foods Inc. who led 12 teams. Keeps vendors on time.')).toBe('Keeps vendors on time.')
    expect(await summary('Analyst at J.D. Power who led 12 studies. Keeps vendors on time.')).toBe('Keeps vendors on time.')
    expect(await summary('Freight broker from C.H. Robinson who booked 48 loads a day. Runs nights.')).toBe('Runs nights.')
  })

  test('a group that only names itself joins the one above', async () => {
    const names = ['Excel', 'QuickBooks', 'ADP', 'Outlook', 'benefits', 'onboarding', 'scheduling', 'payroll']
    const skills = names.map((skill, i) => ({ skill, category: i < 4 ? 'Software' : i < 7 ? 'People' : 'Payroll' }))
    expect((await run({ skills }, { upload: { skills: names.join(', ') }, posting: names.join(', ') })).resume.skills).toBe('Software: Excel, QuickBooks, ADP, Outlook\nPeople: benefits, onboarding, scheduling, payroll')
  })

  test('a student job with nothing for this one is left off only when no printed job is older', async () => {
    const upload = { experience: [job(2025, 2026, 2), { ...job(2022, 2024, 2), title: 'Babysitter' }, { ...job(2019, 2021, 2), title: 'Lawn Care' }], projects: [{ name: 'Menu app', bullets: ['Built it'] }, { name: 'Shoe pitch', bullets: ['Pitched it'] }] }
    const hidden = async (kept: number[]) => {
      const { resume } = await run({ studentJobs: [1, 2], experience: upload.experience.map((e, i) => ({ bullets: kept.includes(i) ? same(e.bullets) : [] })), projects: [{ bullets: ['Built it'] }, { bullets: [] }] }, { upload })
      expect(resume.projects!.map((p) => !!p.hidden)).toEqual([false, true])
      return resume.experience.map((e) => !!e.hidden)
    }
    expect(await hidden([0])).toEqual([false, true, true])
    expect(await hidden([0, 2])).toEqual([false, false, false])
    expect(await hidden([0, 1])).toEqual([false, false, true])
  })

  test('the PDF never runs past its page limit, whichever design they picked', async () => {
    const mixed = (j: ReturnType<typeof job>) => ({ ...j, bullets: j.bullets.map((b, i) => b.slice(0, [70, 150, 95, 185, 120][i % 5]).trim()) })
    const senior = { experience: [job(2020, 2026, 24), job(2014, 2019, 20), job(2006, 2013, 20)].map(mixed) }
    const junior = { experience: [mixed(job(2024, 2026, 45))] }
    for (const template of RESUME_TEMPLATES) {
      for (const [upload, compact, limit] of [[senior, false, 2], [senior, true, 1], [junior, false, 1]] as const) {
        const { resume } = await run({ summary: 'Cook who runs the grill.' }, { upload, input: { template, compact } })
        expect(tailoredResumePdf({ ...resume, template }).getNumberOfPages(), `${template}, limit ${limit}`).toBe(limit)
      }
    }
  })

  test('projects give way too, so a graduate with many still gets one page', async () => {
    const projects = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `App ${i}`, bullets: wide(5) }))
    for (const [n, compact] of [[5, false], [8, true]] as const) {
      const upload = { experience: [job(2026, 2026, 4)], projects: projects(n) }
      const { resume } = await run({ projects: upload.projects.map((p) => ({ bullets: same(p.bullets) })) }, { upload, input: { compact } })
      expect(tailoredResumePdf(resume).getNumberOfPages()).toBe(1)
      expect(resume.projects![0].bullets.length).toBeGreaterThan(0)
    }
  })

  test("a version that can't leave a job off the page has room for its title", async () => {
    const upload = { experience: [job(2024, 2026, 30), job(2022, 2023, 2), job(2021, 2021, 2), job(2020, 2020, 2)] }
    const draft = { studentJobs: [1, 2, 3], experience: [{ bullets: same(wide(30)) }, { bullets: [] }, { bullets: [] }, { bullets: [] }] }
    const { resume } = await run(draft, { upload, input: { mayHide: false } })
    expect(resume.experience.some((e) => e.hidden)).toBe(false)
    expect(tailoredResumePdf(resume).getNumberOfPages()).toBe(1)
  })

  test("the design picked for ours doesn't change how much of their own Word file is kept", async () => {
    const kept = async (template: string) => (await run({}, { upload: { experience: [job(2023, 2026, 40)] }, input: { ownDesign: true, template } })).resume.experience[0].bullets.length
    expect(await kept('minimal')).toBe(await kept('classic'))
  })

  test('jobs listed oldest first keep the newest one longest', async () => {
    const { resume } = await run({}, { upload: { experience: [job(2006, 2013, 24), job(2014, 2019, 24), job(2020, 2026, 24)] } })
    const [old, middle, current] = resume.experience.map((e) => e.bullets.length)
    expect(current).toBe(24)
    expect(old).toBeLessThanOrEqual(middle)
    expect(old).toBeLessThan(24)
  })

  test('many jobs, certificates and extra sections still fit the limit in every design', async () => {
    const long = (n: number) => wide(n).map((b, i) => b.slice(0, [110, 170, 140][i % 3]).trim())
    const summary = 'Office manager who runs payroll, scheduling, buying and travel for busy sites. '.repeat(4).trim()
    const busy = { experience: Array.from({ length: 7 }, (_, i) => ({ ...job(2025 - 2 * i, 2026 - 2 * i, 0), bullets: long(6) })), certifications: ['ServSafe', 'Notary'], education: [{ degree: 'B.A. History', institution: 'State', location: 'Austin, TX', dates: '2008 – 2012' }] }
    const early = { experience: [2025, 2024, 2023].map((y) => ({ ...job(y, y, 0), bullets: wide(5).map((b) => b.slice(0, 90)) })), certifications: ['ServSafe', 'Notary', 'CPR'], otherSections: [{ heading: 'Volunteering', entries: [{ name: 'Food bank', bullets: wide(3) }] }, { heading: 'Awards', lines: ['Cook of the month', 'Best plate', 'Team prize'] }] }
    const trained = { ...early, otherSections: [{ heading: 'Training', lines: Array.from({ length: 18 }, (_, i) => `Short course ${i} (2022)`) }] }
    for (const template of RESUME_TEMPLATES) {
      for (const [upload, compact] of [[busy, true], [early, false], [trained, false]] as const) {
        const { resume } = await run({ summary }, { upload: upload as never, input: { template, compact } })
        expect(tailoredResumePdf({ ...resume, template }).getNumberOfPages(), `${template}, compact ${compact}`).toBe(1)
        expect(resume.experience[0].bullets.length).toBeGreaterThanOrEqual(2)
      }
    }
  })

  test('lines from the rest go before any bullet when the page runs over, in the order given', async () => {
    const upload = { experience: [job(2024, 2026, 22)], otherSections: [{ heading: 'Volunteer', lines: wide(3) }, { heading: 'Hobbies', lines: wide(3) }] }
    const { resume } = await run({ cutNext: ['x1', 'x0'] }, { upload })
    expect(resume.otherSections!.map((o) => o.heading)).toEqual(['Volunteer'])
    expect(resume.experience[0].bullets).toHaveLength(22)
    expect(resume.deletedSections).toHaveLength(1)
  })
})
