import { afterEach, describe, expect, test, vi } from 'vitest'
import { addSkill, addTie, addTies, applyAnswers, chosenOrder, draftToRevise, finishSkills, restoreBullet, editedResume, savedResume, openResumeEditor, postingTitleInSummary, remainingGaps, restoreSection, openPanelOn, returnToTab, saveResumeEdit, scoreMove, showsSkill, shownSections, takeOffSkill, undoTie, withSections } from './resume-edit'
import { getTailoredHistory } from './storage'
import { trustedNotes } from './ai/resume-grounding'
import type { TailoredResume } from '../types'

const resume: TailoredResume = {
  name: 'Pat Lee', phone: '', email: 'pat@example.com', website: '',
  summary: 'Backend engineer.',
  experience: [{ title: 'Engineer', company: 'Northwind', location: 'Remote', dates: '2022 - now', bullets: ['Built the billing service'] }],
  projects: [{ name: 'Ledger', bullets: ['Wrote a CLI'] }],
  education: [{ institution: 'State U', degree: 'BSc', location: '', dates: '2018', bullets: [] }],
  skills: 'TypeScript, Postgres',
  certifications: ['AWS SAA'],
  otherSections: [{ heading: 'Talks', lines: ['Spoke at a meetup'] }],
  atsScore: 72,
  atsGaps: ['Kafka', 'Go', 'Terraform'],
}

describe("the note on a summary that uses the posting's title (#244)", () => {
  const fullStack = (summary: string): TailoredResume => ({
    ...resume, summary, experience: [{ ...resume.experience[0], title: 'Full Stack Developer' }],
  })

  test('shows when the summary opens with a title none of the jobs carry', () => {
    expect(postingTitleInSummary(fullStack('Software Engineer who builds web applications.'), 'Software Engineer')).toEqual({ title: 'Software Engineer', shorter: false })
  })

  test('matches the title without its level or a scraped suffix', () => {
    expect(postingTitleInSummary(fullStack('Software Engineer who builds web applications.'), 'Senior Software Engineer, Payments (Remote)')).toEqual({ title: 'Software Engineer', shorter: false })
  })

  test("not when the summary keeps the user's own title", () => {
    expect(postingTitleInSummary(fullStack('Full Stack Developer who builds web applications.'), 'Software Engineer')).toBeUndefined()
  })

  test("not when one of the user's jobs already has that title, with or without a level", () => {
    const r = { ...fullStack('Software Engineer who builds web applications.'), experience: [{ ...resume.experience[0], title: 'Senior Software Engineer' }] }
    expect(postingTitleInSummary(r, 'Software Engineer')).toBeUndefined()
  })

  test('goes once the title is edited out of the summary', () => {
    expect(postingTitleInSummary(fullStack('Developer who builds web applications.'), 'Software Engineer')).toBeUndefined()
  })

  test('not for a one-word posting title, which may be any word in the summary', () => {
    expect(postingTitleInSummary(fullStack('Full Stack Developer who works with every designer.'), 'Designer')).toBeUndefined()
  })

  test('not once the experience section is deleted, with no job titles left to compare', () => {
    expect(postingTitleInSummary({ ...fullStack('Software Engineer who builds web applications.'), experience: [] }, 'Software Engineer')).toBeUndefined()
  })

  test("shows a shorter form of the posting's title, flagged as shorter (#253)", () => {
    expect(postingTitleInSummary(fullStack('Software Engineer building full-stack applications.'), 'Software Development Engineer')).toEqual({ title: 'Software Engineer', shorter: true })
  })

  test('a shorter form may skip any words but the last, after levels are dropped', () => {
    expect(postingTitleInSummary(fullStack('Data Engineer who builds pipelines.'), 'Senior Data Platform Engineer')).toEqual({ title: 'Data Engineer', shorter: true })
  })

  test("no shorter form when one of the user's jobs has it", () => {
    const r = { ...fullStack('Software Engineer building full-stack applications.'), experience: [{ ...resume.experience[0], title: 'Software Engineer II' }] }
    expect(postingTitleInSummary(r, 'Software Development Engineer')).toBeUndefined()
  })

  test("one word of the posting's title never counts as a shorter form", () => {
    expect(postingTitleInSummary(fullStack('Engineer building full-stack applications.'), 'Software Development Engineer')).toBeUndefined()
  })

  test("no shorter form when one of the user's jobs has the posting's full title", () => {
    const r = { ...fullStack('Software Engineer building full-stack applications.'), experience: [{ ...resume.experience[0], title: 'Software Development Engineer' }] }
    expect(postingTitleInSummary(r, 'Software Development Engineer')).toBeUndefined()
  })

  test('a shorter form counts only where the summary opens, after an article', () => {
    expect(postingTitleInSummary(fullStack('A Software Engineer building full-stack applications.'), 'Software Development Engineer')).toEqual({ title: 'Software Engineer', shorter: true })
    expect(postingTitleInSummary(fullStack('Full Stack Developer with experience in test automation.'), 'Software Engineer in Test')).toBeUndefined()
  })

  test('not for a posting with no title', () => {
    expect(postingTitleInSummary(fullStack('Developer who builds web applications.'), '')).toBeUndefined()
  })
})

describe('gap chips after an edit', () => {
  test('a gap goes once its keyword appears anywhere in the edited text, in any case', () => {
    const edited = {
      ...resume,
      skills: 'TypeScript, Postgres, kafka',
      otherSections: [{ heading: 'Talks', lines: ['Terraform at scale'] }],
    }
    expect(remainingGaps(resume.atsGaps, edited)).toEqual(['Go'])
  })

  test('the location and every link count, as printed on the contact line', () => {
    const edited = { ...resume, location: 'Toronto, ON', links: ['pat.dev', 'github.com/patlee/terraform-demo'] }
    expect(remainingGaps(['Toronto', 'Terraform', 'Kafka'], edited)).toEqual(['Kafka'])
  })

  test('a keyword only inside another word does not clear it', () => {
    expect(remainingGaps(['Go'], { ...resume, summary: 'Ex-Google engineer.' })).toEqual(['Go'])
  })

  test('keywords with symbols match as written', () => {
    const edited = { ...resume, skills: 'C++, Node.js and CI/CD' }
    expect(remainingGaps(['C++', 'node.js', 'CI/CD', 'C#'], edited)).toEqual(['C#'])
  })

  test('no gaps stays no gaps', () => {
    expect(remainingGaps(undefined, resume)).toEqual([])
  })
})

function fakeLocal(data: Record<string, unknown> = {}) {
  vi.stubGlobal('chrome', { storage: { local: {
    get: async (k: string) => (k in data ? { [k]: data[k] } : {}),
    set: async (o: Record<string, unknown>) => { Object.assign(data, o) },
  } } })
  return data
}
const job = { title: 'Engineer', company: 'Northwind', url: 'https://jobs.example/1', description: 'x' }

afterEach(() => vi.unstubAllGlobals())

describe('saving an edit', () => {
  const now = new Date('2026-11-05T10:00:00Z')

  test('keeps the score, clears typed gaps and marks it edited', () => {
    const draft = { ...resume, skills: 'TypeScript, Go', atsScore: 99, atsGaps: [] }
    expect(editedResume(resume, draft, now)).toEqual({
      ...resume,
      skills: 'TypeScript, Go',
      atsGaps: ['Kafka', 'Terraform'],
      atsGapsBeforeEdits: ['Kafka', 'Go', 'Terraform'],
      editedAt: '2026-11-05T10:00:00.000Z',
    })
  })

  test('editing again measures gaps against the score, so a deleted keyword brings its gap back', () => {
    const first = editedResume(resume, { ...resume, skills: 'Go, Kafka' }, now)
    expect(first.atsGaps).toEqual(['Terraform'])
    const second = editedResume(first, { ...first, skills: 'Kafka' }, now)
    expect(second.atsGaps).toEqual(['Go', 'Terraform'])
  })

  test('a template picked on an unedited resume saves the template and leaves it unedited (#119)', () => {
    expect(savedResume(resume, { ...resume, skills: 'typed but not counted', template: 'modern', accent: '#0F766E' }, false, now)).toEqual({ ...resume, template: 'modern', accent: '#0F766E' })
  })

  test('a template picked on an edited resume keeps the edit and its mark (#119)', () => {
    const saved = savedResume(resume, { ...resume, skills: 'TypeScript, Go', template: 'compact' }, true, now)
    expect(saved).toMatchObject({ skills: 'TypeScript, Go', template: 'compact', editedAt: '2026-11-05T10:00:00.000Z' })
  })

  test('overwrites that entry in local History and nothing else', async () => {
    fakeLocal({ tailoredHistory: [
      { id: 'a', job, resume, createdAt: '2026-10-01T00:00:00Z', account: 'u1' },
      { id: 'b', job, resume, createdAt: '2026-10-02T00:00:00Z' },
    ] })
    const saved = editedResume(resume, { ...resume, name: 'P. Lee' }, now)
    await saveResumeEdit('a', saved)
    const [a, b] = await getTailoredHistory()
    expect(a).toEqual({ id: 'a', job, resume: saved, createdAt: '2026-10-01T00:00:00Z', account: 'u1' })
    expect(b.resume).toBe(resume)
  })

  test('an entry not in this browser is left alone', async () => {
    const data = fakeLocal({ tailoredHistory: [] })
    await saveResumeEdit('gone', editedResume(resume, resume, now))
    expect(data.tailoredHistory).toEqual([])
  })
})

describe('moving and deleting sections', () => {
  test('the editor lists the sections the resume has, in print order', () => {
    expect(shownSections(resume)).toEqual([
      { key: 'summary' }, { key: 'experience' }, { key: 'projects' }, { key: 'education' },
      { key: 'certifications' }, { key: 'skills' }, { key: 'other', index: 0 },
    ])
  })

  test('a new order is saved, and extra sections move with their "other" place', () => {
    const two = { ...resume, otherSections: [{ heading: 'Talks', lines: ['x'] }, { heading: 'Awards', lines: ['y'] }] }
    const [summary, experience, , , , skills, talks, awards] = shownSections(two)
    const moved = withSections(two, [awards, skills, summary, experience, talks])
    expect(moved.sectionOrder).toEqual(['other', 'skills', 'summary', 'experience', 'other'])
    expect(moved.otherSections!.map((s) => s.heading)).toEqual(['Awards', 'Talks'])
    expect(shownSections(moved)).toEqual([{ key: 'other', index: 0 }, { key: 'skills' }, { key: 'summary' }, { key: 'experience' }, { key: 'other', index: 1 }])
  })

  test('a section left out of the list is deleted', () => {
    const kept = shownSections(resume).filter((s) => s.key === 'experience' || s.key === 'education')
    const r = withSections(resume, kept)
    expect(r.summary).toBeUndefined()
    expect(r.projects).toBeUndefined()
    expect(r.certifications).toBeUndefined()
    expect(r.skills).toBeUndefined()
    expect(r.otherSections).toEqual([])
    expect(r.experience).toEqual(resume.experience)
    expect(shownSections(r)).toEqual([{ key: 'experience' }, { key: 'education' }])
  })

  test('deleting experience or education empties it', () => {
    const r = withSections(resume, shownSections(resume).filter((s) => s.key !== 'experience' && s.key !== 'education'))
    expect(r.experience).toEqual([])
    expect(r.education).toEqual([])
  })
})

describe('restoring a deleted section', () => {
  const titled = (r: TailoredResume) => shownSections(r).map((s) => (s.key === 'other' ? r.otherSections![s.index].heading : s.key))
  const without = (r: TailoredResume, key: string) => withSections(r, shownSections(r).filter((s) => (s.key === 'other' ? r.otherSections![s.index].heading : s.key) !== key))

  test.each(['summary', 'experience', 'projects', 'education', 'certifications', 'skills', 'Talks'])('%s comes back with its text, in its place', (key) => {
    const deleted = without(resume, key)
    expect(titled(deleted)).not.toContain(key)
    expect(deleted.deletedSections).toHaveLength(1)
    const back = restoreSection(deleted, 0)
    expect(titled(back)).toEqual(titled(resume))
    expect(back.deletedSections).toEqual([])
    const { sectionOrder: _o, deletedSections: _d, ...content } = back
    expect(content).toEqual(resume)
  })

  test('an extra section between two others goes back between them', () => {
    const three = { ...resume, otherSections: [{ heading: 'Talks', lines: ['x'] }, { heading: 'Volunteering', lines: ['Food bank'] }, { heading: 'Awards', lines: ['y'] }] }
    const back = restoreSection(without(three, 'Volunteering'), 0)
    expect(back.otherSections).toEqual(three.otherSections)
    expect(titled(back)).toEqual(titled(three))
  })

  test('two deleted sections go back in their places, restored in either order', () => {
    const deleteBoth = (first: string, second: string) => without(without(resume, first), second)
    for (const [first, second] of [['education', 'certifications'], ['certifications', 'education']]) {
      const both = deleteBoth(first, second)
      expect(titled(restoreSection(restoreSection(both, 0), 0))).toEqual(titled(resume))
      expect(titled(restoreSection(restoreSection(both, 1), 0))).toEqual(titled(resume))
    }
  })

  test('with three deleted from the top, the oldest still goes back near the top', () => {
    const three = without(without(without(resume, 'experience'), 'summary'), 'projects')
    expect(titled(restoreSection(three, 0))[0]).toBe('experience')
  })

  test('moving sections leaves nothing to restore', () => {
    const [summary, experience, ...rest] = shownSections(resume)
    expect(withSections(resume, [experience, summary, ...rest]).deletedSections).toBeUndefined()
  })

  test('a stored place past the end of the list clamps to the end', () => {
    const deleted = without(resume, 'summary')
    const back = restoreSection({ ...deleted, deletedSections: [{ ...deleted.deletedSections![0], index: 99 }] }, 0)
    expect(titled(back).slice(-1)[0]).toBe('summary')
    expect(back.summary).toBe(resume.summary)
  })

  test('a deleted section prints nowhere', () => {
    const deleted = without(resume, 'certifications')
    expect(deleted.certifications).toBeUndefined()
    expect(titled(deleted)).not.toContain('certifications')
  })
})

describe('the order saved for future resumes', () => {
  test('is the shown order, with deleted sections back in their places', () => {
    const two = { ...resume, otherSections: [{ heading: 'Talks', lines: ['x'] }, { heading: 'Awards', lines: ['y'] }] }
    const [summary, experience, , education, certifications, skills, talks, awards] = shownSections(two)
    const deleted = withSections(two, [summary, experience, education, certifications, skills, talks, awards])
    const [s, e, ed, c, sk, t, a] = shownSections(deleted)
    const moved = withSections(deleted, [s, e, ed, c, sk, a, t])
    expect(chosenOrder(moved)).toEqual({
      sectionOrder: ['summary', 'experience', 'projects', 'education', 'certifications', 'skills', 'other', 'other'],
      headings: ['Awards', 'Talks'],
    })
  })
})

describe('the editor tab returns to the job tab (#223)', () => {
  function fakeTabs(active: { id?: number; index: number; windowId: number } | undefined) {
    const chrome = {
      runtime: { getURL: (p: string) => `chrome-extension://id/${p}` },
      tabs: {
        query: vi.fn(async () => (active ? [active] : [])),
        create: vi.fn(async () => ({})),
        update: vi.fn(async (id: number) => ({ id, windowId: 7 })),
      },
      windows: { update: vi.fn(async () => ({})) },
      sidePanel: { open: vi.fn(async () => {}), setOptions: vi.fn(async () => {}) },
    }
    vi.stubGlobal('chrome', chrome)
    return chrome
  }

  test('the editor opens next to the job tab and remembers it', async () => {
    const chrome = fakeTabs({ id: 42, index: 3, windowId: 7 })
    await openResumeEditor('a b')
    expect(chrome.tabs.create).toHaveBeenCalledWith({
      url: 'chrome-extension://id/src/editor/index.html?id=a%20b&from=42', openerTabId: 42, index: 4,
    })
  })

  test('with no active tab it opens as before', async () => {
    const chrome = fakeTabs(undefined)
    await openResumeEditor('x')
    expect(chrome.tabs.create).toHaveBeenCalledWith({ url: 'chrome-extension://id/src/editor/index.html?id=x' })
  })

  test('Done makes the job tab active in a focused window', async () => {
    const chrome = fakeTabs(undefined)
    await returnToTab(42)
    expect(chrome.tabs.update).toHaveBeenCalledWith(42, { active: true })
    expect(chrome.windows.update).toHaveBeenCalledWith(7, { focused: true })
  })

  test('Done opens the side panel on the job tab, inside the click (#522)', () => {
    const chrome = fakeTabs(undefined)
    openPanelOn(42)
    expect(chrome.sidePanel.setOptions).toHaveBeenCalledWith({ tabId: 42, path: 'src/popup/index.html?tab=42', enabled: true })
    expect(chrome.sidePanel.open).toHaveBeenCalledWith({ tabId: 42 })
  })

  test('a closed job tab never throws', async () => {
    const chrome = fakeTabs(undefined)
    chrome.tabs.update.mockRejectedValueOnce(new Error('No tab with id: 42'))
    await expect(returnToTab(42)).resolves.toBeUndefined()
    chrome.sidePanel.open.mockRejectedValueOnce(new Error('No tab with id: 42'))
    expect(() => openPanelOn(42)).not.toThrow()
  })
})

describe('a missing skill a tool on the resume shows (#455)', () => {
  const postgres = { skill: 'PostgreSQL', via: 'Supabase', points: 9 }
  const salesforce = { skill: 'Salesforce', via: 'Salesforce CPQ', points: 4 }
  const offered: TailoredResume = {
    ...resume,
    skills: 'TypeScript, Supabase, Figma',
    atsGaps: ['PostgreSQL', 'Kafka'],
    toolTies: [postgres, salesforce],
    changes: { reworded: 0, movedUp: 0, trimmed: 0, unchanged: 2, bullets: [], mentions: [] },
  }
  const added = addTies(offered, [])

  test('a suggested tie goes on the resume with its source, drops the gap and raises the score', () => {
    expect(added.skills).toBe('TypeScript, Supabase, PostgreSQL (via Supabase), Figma')
    expect(added.atsGaps).toEqual(['Kafka'])
    expect(added.atsScore).toBe(81)
    expect(added.changes?.skills).toEqual({ added: ['PostgreSQL (via Supabase)'], removed: [], reordered: false })
    expect(added.toolTies).toEqual([{ ...postgres, gaps: ['PostgreSQL'] }])
    expect(added.editedAt).toBeUndefined()
  })

  test('Remove puts the resume, gap and score back', () => {
    const { toolTies: _t, ...before } = offered
    expect(undoTie(added, added.toolTies![0])).toEqual({ ...before, atsGaps: ['Kafka', 'PostgreSQL'], changes: { ...offered.changes, skills: { added: [], removed: [], reordered: false } }, toolTies: [{ ...postgres, removed: true }] })
  })

  test('Add back after Remove puts it on again', () => {
    const removed = undoTie(added, added.toolTies![0])
    expect(addTie(removed, removed.toolTies![0])).toEqual(added)
  })

  test('a tie removed on another resume is left off, and can be added back here', () => {
    const next = addTies(offered, [{ skill: 'postgresql', via: 'supabase' }])
    expect(next.skills).toBe(offered.skills)
    expect(next.toolTies).toEqual([{ ...postgres, removed: true }])
    expect(addTie(next, next.toolTies![0]).skills).toBe(added.skills)
    expect(addTies({ ...offered, atsGaps: ['Kafka'] }, [postgres]).toolTies).toBeUndefined()
  })

  test('the score stops at 100, and Remove takes off only what was added', () => {
    const near = addTies({ ...offered, atsScore: 97 }, [])
    expect(near.atsScore).toBe(100)
    expect(undoTie(near, near.toolTies![0]).atsScore).toBe(97)
  })

  test('a years requirement stays a gap', () => {
    const next = addTies({ ...offered, atsGaps: ['PostgreSQL', 'PostgreSQL: 5+ years'], atsRequirements: ['PostgreSQL: 5+ years'] }, [])
    expect(next.atsGaps).toEqual(['PostgreSQL: 5+ years'])
    expect(next.atsRequirements).toEqual(['PostgreSQL: 5+ years'])
  })

  test('the gap stays gone after a later edit, and Remove after an edit brings it back', () => {
    const edited = editedResume(added, { ...added, skills: 'TypeScript, PostgreSQL (via Supabase)' })
    expect(edited.atsGaps).toEqual(['Kafka'])
    expect(undoTie(edited, edited.toolTies![0])).toMatchObject({ skills: 'TypeScript', atsGaps: ['Kafka', 'PostgreSQL'], atsGapsBeforeEdits: ['Kafka', 'PostgreSQL'] })
    const retyped = editedResume(added, { ...added, skills: 'TypeScript, PostgreSQL' })
    expect(undoTie(retyped, retyped.toolTies![0])).toMatchObject({ atsGaps: ['Kafka'], atsScore: 81 })
    const back = addTie(undoTie(edited, edited.toolTies![0]), edited.toolTies![0])
    expect(back).toMatchObject({ skills: 'TypeScript, PostgreSQL (via Supabase)', atsGaps: ['Kafka'], atsGapsBeforeEdits: ['Kafka'] })
  })

  test('with no skills section the skill goes beside the tool in a bullet, and no skill is listed as added', () => {
    const { skills: _s, ...rest } = offered
    const next = addTies({ ...rest, experience: [{ ...resume.experience[0], bullets: ['Built the app on Supabase'] }] }, [])
    expect(next.experience[0].bullets).toEqual(['Built the app on Supabase (PostgreSQL)'])
    expect(next.changes?.skills).toBeUndefined()
    expect(undoTie(next, next.toolTies![0]).experience[0].bullets).toEqual(['Built the app on Supabase'])
  })

  test('adds nothing when the resume has nowhere to write it, or no gap it fills', () => {
    const { skills: _s, ...rest } = offered
    expect(addTies({ ...rest, experience: [{ ...resume.experience[0], bullets: ["Moved Supabase's auth to SSO"] }] }, []).toolTies).toBeUndefined()
    expect(addTies({ ...offered, atsGaps: ['Kafka'] }, []).toolTies).toBeUndefined()
    expect(addTies(resume, [])).toEqual(resume)
  })
})

describe('Use my original on a reworded bullet (#455)', () => {
  const from = 'Built a live dashboard used by 300 support agents'
  const to = 'Built a real-time dashboard in TypeScript used by 300 support agents'
  const resume = (bullet: string): TailoredResume => ({
    name: 'Pat Lee', email: '', phone: '', website: '', education: [],
    experience: [{ title: 'Developer', company: 'Northbeam', location: '', dates: '2022', bullets: [bullet, 'Ran the on-call rotation'] }],
    atsScore: 79, atsGaps: ['RAG'],
    changes: { reworded: 2, movedUp: 0, unchanged: 1, trimmed: 0, mentions: [], bullets: [{ at: 'Developer, Northbeam', from, to }, { at: 'Developer, Northbeam', from: 'Ran on-call', to: 'Ran the on-call rotation' }] },
  })
  const now = new Date('2026-12-17T12:00:00Z')

  test('puts the original wording back and counts it as kept', () => {
    const back = restoreBullet(resume(to), resume(to).changes!.bullets[0], now)
    expect(back.experience[0].bullets).toEqual([from, 'Ran the on-call rotation'])
    expect(back.changes).toMatchObject({ reworded: 1, unchanged: 2, bullets: [{ from: 'Ran on-call', to: 'Ran the on-call rotation' }] })
  })

  test('a joined bullet splits back into its originals, and the headings after it move down (#653)', () => {
    const joined = resume(to)
    joined.changes!.bullets[0].from = `${from}\nWired it to the ticket queue`
    joined.experience[0].groups = [{ heading: 'Dashboards', at: 0 }, { heading: 'Support', at: 1 }]
    const back = restoreBullet(joined, joined.changes!.bullets[0], now)
    expect(back.experience[0].bullets).toEqual([from, 'Wired it to the ticket queue', 'Ran the on-call rotation'])
    expect(back.experience[0].groups).toEqual([{ heading: 'Dashboards', at: 0 }, { heading: 'Support', at: 2 }])
  })

  test('an original split into two bullets comes back once (#653)', () => {
    const split = resume(to)
    split.experience[0].bullets[1] = 'Wired it to the ticket queue'
    split.changes!.bullets[1] = { at: 'Developer, Northbeam', from, to: 'Wired it to the ticket queue' }
    const once = restoreBullet(split, split.changes!.bullets[0], now)
    expect(once.experience[0].bullets).toEqual([from, 'Wired it to the ticket queue'])
    expect(restoreBullet(once, once.changes!.bullets[0], now).experience[0].bullets).toEqual([from])
  })

  test('marks the score as from before the edit, as an edit in the editor does', () => {
    const back = restoreBullet(resume(to), resume(to).changes!.bullets[0], now)
    expect(back).toMatchObject({ atsScore: 79, atsGaps: ['RAG'], editedAt: now.toISOString() })
  })

  test('leaves a bullet the user has since rewritten alone', () => {
    const edited = resume('My own words about the dashboard')
    expect(restoreBullet(edited, edited.changes!.bullets[0], now)).toBe(edited)
  })
})

describe('a skill the user says they have, from the posting (#455)', () => {
  const scored: TailoredResume = { ...resume, atsMatch: { tier1Covered: ['TypeScript', 'Postgres'], tier1Missing: ['Kafka', 'Go'], tier2Covered: [], tier2Missing: ['Terraform'], gatingGaps: [] } }

  test("goes on the end of the skills list in the posting's words, closes the gap and raises the match by what it counts for", () => {
    const added = addSkill(scored, 'Kafka')
    expect(added.skills).toBe('TypeScript, Postgres, Kafka')
    expect(added.atsGaps).toEqual(['Go', 'Terraform'])
    expect(added.atsScore).toBe(90)
    expect(added.addedSkills).toEqual([{ skill: 'Kafka', points: 18, from: scored.atsScore }])
  })

  test('joins the last group of a grouped list', () => {
    expect(addSkill({ ...scored, skills: 'Languages: TypeScript\nData: Postgres' }, 'Kafka').skills).toBe('Languages: TypeScript\nData: Postgres, Kafka')
  })

  test('counts the skills added before it, and stops the match at 100', () => {
    const both = addSkill(addSkill(scored, 'Kafka'), 'Go')
    expect(both.atsScore).toBe(100)
    expect(both.addedSkills?.[1]).toEqual({ skill: 'Go', points: 10, from: 90 })
  })

  test('comes off again with its gap and points, leaving the rest as it was', () => {
    const off = takeOffSkill(addSkill(scored, 'Kafka'), 'Kafka')
    expect(off.skills).toBe('TypeScript, Postgres')
    expect(off.atsGaps).toContain('Kafka')
    expect(off.atsScore).toBe(72)
    expect(off.addedSkills).toEqual([])
  })

  test('leaves the score alone on a result saved before the match was kept', () => {
    const added = addSkill(resume, 'Kafka')
    expect(added.atsScore).toBe(72)
    expect(added.atsGaps).toEqual(['Go', 'Terraform'])
  })

  test('needs a skills section to go in', () => {
    const none = { ...scored, skills: undefined }
    expect(addSkill(none, 'Kafka')).toBe(none)
  })
})

describe('answers from earlier jobs on a finished resume (#686)', () => {
  const yes = (skill: string) => ({ skill, have: true, jobs: [] })
  const match = (missing: string[]) => ({ tier1Covered: ['Excel'], tier1Missing: missing, tier2Covered: [], tier2Missing: [], gatingGaps: [] })
  const finished = (skills: string | undefined, gaps: string[]): TailoredResume => ({ ...resume, skills, atsScore: 50, atsGaps: gaps, atsMatch: match(gaps) })

  test('clears a choice of two with the one they picked, and puts it back whole', () => {
    const added = addSkill(finished('Excel', ['Tableau or Power BI']), 'Tableau', 'Tableau or Power BI')
    expect(added).toMatchObject({ skills: 'Excel, Tableau', atsGaps: [] })
    expect(added.atsScore).toBeGreaterThan(50)
    expect(takeOffSkill(added, 'Tableau')).toMatchObject({ skills: 'Excel', atsGaps: ['Tableau or Power BI'], atsScore: 50 })
  })

  test('taking off a skill Skills already had leaves it there (#710)', () => {
    const r = finished('Word, Excel', ['Excel'])
    const added = addSkill(r, 'Excel')
    expect(added).toMatchObject({ skills: 'Word, Excel', atsGaps: [] })
    expect(takeOffSkill(added, 'Excel')).toEqual({ ...r, addedSkills: [] })
  })

  test.each([
    ['CRM (Salesforce), Excel', 'CRM (Salesforce)'],
    ['Excel', 'Kubernetes (K8s)'],
    ['Excel', 'Planning, budgeting and forecasting'],
    ['Planning, budgeting and forecasting, Excel', 'Planning, budgeting and forecasting'],
    ['Excel,Word', 'SAP'],
    ['Office: Excel\n\nFinance: QuickBooks', 'SAP'],
    ['Excel (broken', 'SAP'],
    ['', 'SAP'],
  ])('%j is the same after %s is tapped on and off (#710)', (skills, skill) => {
    const r = finished(skills, [skill])
    const added = addSkill(r, skill)
    expect(added.skills!.split(skill)).toHaveLength(2)
    expect(addSkill(finished(added.skills, [skill]), skill).skills).toBe(added.skills)
    expect(takeOffSkill(added, skill)).toEqual({ ...r, addedSkills: [] })
  })

  const orders = <T,>(items: T[]): T[][] => (items.length < 2 ? [items] : items.flatMap((x, i) => orders(items.filter((_, j) => j !== i)).map((rest) => [x, ...rest])))
  test.each([
    ['QuickBooks', ['Excel', 'Microsoft Office (Word, Excel, PowerPoint)', 'Word']],
    ['Scheduling', ['forecasting', 'budgeting, forecasting', 'Planning, budgeting, forecasting']],
    ['Tools: Jira', ['Salesforce', 'CRM (Salesforce)', 'CRM']],
    ['Excel, Word', ['Excel', 'Word/Excel', 'SAP']],
  ])('%s survives every order of tapping skills that share words on and off (#710)', (skills, names) => {
    const r = finished(skills, names)
    for (const on of orders(names)) for (const off of orders(names)) {
      let now = on.reduce((acc, s) => addSkill(acc, s), r)
      for (const [i, s] of off.entries()) {
        now = takeOffSkill(now, s)
        for (const kept of off.slice(i + 1)) expect(showsSkill({ ...now, summary: '', experience: [] }, kept)).toBe(true)
        expect(now.atsGaps).toHaveLength(i + 1)
      }
      expect(now).toMatchObject({ skills, atsScore: 50, addedSkills: [] })
    }
  })

  test('takes off only the copy it added, wherever the person moved it (#710)', () => {
    const added = addSkill(finished('Excel, Word', ['SAP']), 'SAP')
    expect(takeOffSkill({ ...added, skills: 'SAP, Excel, Word' }, 'SAP').skills).toBe('Excel, Word')
    expect(takeOffSkill({ ...added, skills: 'Tools: SAP, Excel' }, 'SAP').skills).toBe('Tools: Excel')
    expect(takeOffSkill({ ...added, skills: 'Excel, SAP, Word, sap' }, 'SAP').skills).toBe('Excel, SAP, Word')
  })

  test('says how far a skill moved the match only while that is still the match (#710)', () => {
    const r = finished('Excel', ['Asana', 'Jira'])
    const one = addSkill(r, 'Asana')
    const both = addSkill(one, 'Jira')
    expect(scoreMove(one, 'Asana')).toEqual({ from: r.atsScore, to: one.atsScore })
    expect(scoreMove(both, 'Jira')).toEqual({ from: one.atsScore, to: both.atsScore })
    expect(scoreMove(both, 'Asana')).toBeNull()
    expect(scoreMove(takeOffSkill(both, 'Asana'), 'Jira')).toBeNull()
    expect(scoreMove({ ...one, addedSkills: [{ skill: 'Asana', points: one.atsScore! - 50 }] }, 'Asana')).toBeNull()
    const two = addSkill(addSkill(finished('Excel', ['Asana', 'Asana or Trello']), 'Asana'), 'Asana', 'Asana or Trello')
    expect(scoreMove(two, 'Asana')).toEqual({ from: 50, to: two.atsScore })
  })

  test('counts a skill the writer already listed without printing it twice', () => {
    const done = applyAnswers(finished('Excel, QuickBooks', ['QuickBooks']), [yes('QuickBooks')], ['QuickBooks'])
    expect(done).toMatchObject({ skills: 'Excel, QuickBooks', atsGaps: [], fromAnswers: ['QuickBooks'] })
    expect(done.atsScore).toBeGreaterThan(50)
  })

  test("adds a saved skill the run still calls missing, in the posting's words", () => {
    const done = applyAnswers(finished('Excel', ['Microsoft PowerPoint', 'SAP']), [yes('PowerPoint'), { ...yes('SAP'), have: false }], [])
    expect(done).toMatchObject({ skills: 'Excel, Microsoft PowerPoint', atsGaps: ['SAP'], fromAnswers: ['PowerPoint'] })
  })

  test("remembers one the posting names without 'Microsoft'", () => {
    const done = applyAnswers(finished('QuickBooks', ['Excel']), [yes('Microsoft Excel')], [])
    expect(done).toMatchObject({ skills: 'QuickBooks, Excel', fromAnswers: ['Microsoft Excel'] })
  })

  test('one skill clears every requirement that names it, and taking it off puts them back', () => {
    const r = finished('Excel', ['Asana or Trello', 'Asana or Monday.com'])
    const done = applyAnswers(r, [yes('Asana')], [])
    expect(done).toMatchObject({ skills: 'Excel, Asana', atsGaps: [], fromAnswers: ['Asana'] })
    expect(takeOffSkill(done, 'Asana')).toMatchObject({ skills: 'Excel', atsGaps: r.atsGaps, atsScore: 50, addedSkills: [] })
  })

  test('a certificate the writer already placed is not listed again', () =>
    expect(addSkill({ ...finished('Excel', ['Notary license']), certifications: ['Notary license'] }, 'Notary license')).toMatchObject({ skills: 'Excel', atsGaps: [] }))

  test('a word inside another entry is not the skill', () => {
    const added = addSkill(finished('Word processing, Scheduling', ['Word']), 'Word')
    expect(added.skills).toBe('Word processing, Scheduling, Word')
    expect(takeOffSkill(added, 'Word').skills).toBe('Word processing, Scheduling')
    const r = { ...finished(undefined, ['Teams']), experience: [{ ...resume.experience[0], bullets: ['Managed teams of 5'] }] }
    expect(addSkill(r, 'Teams')).toBe(r)
  })

  test('an entry with a detail in brackets is not listed twice', () =>
    expect(addSkill(finished('Office: Excel (pivot tables), Scheduling', ['Microsoft Excel']), 'Microsoft Excel').skills).toBe('Office: Excel (pivot tables), Scheduling'))

  test.each([['CRM (HubSpot), Scheduling', 'HubSpot'], ['Microsoft Office (Word, Excel), Scheduling', 'Excel'], ['Word/Excel, Scheduling', 'Excel'], ['Scheduling | Excel | SAP', 'Excel'], ['PL/SQL, Scheduling', 'PL/SQL']])('%s already lists %s', (skills, skill) =>
    expect(addSkill(finished(skills, [skill]), skill).skills).toBe(skills))

  test('lists C next to C++', () => expect(addSkill(finished('C++, C#', ['C']), 'C').skills).toBe('C++, C#, C'))

  test('a No keeps off the skill another tool would show', () => {
    const r = { ...finished('Supabase', ['PostgreSQL']), toolTies: [{ skill: 'PostgreSQL', via: 'Supabase', points: 9 }] }
    expect(finishSkills(r, [], [], []).skills).toBe('Supabase, PostgreSQL (via Supabase)')
    expect(finishSkills(r, [], [{ ...yes('PostgreSQL'), have: false }], []).skills).toBe('Supabase')
  })

  test('Regenerate never gets the half of a choice they left out', () => {
    const added = addSkill(finished('Excel', ['Tableau or Power BI']), 'Tableau', 'Tableau or Power BI')
    expect(trustedNotes(undefined, { ...draftToRevise(added), hasEdits: true })).not.toContain('Power BI')
  })

  test('names only the sent facts that reached the resume', () => {
    expect(applyAnswers(finished('Excel', []), [yes('Gusto')], ['Gusto']).fromAnswers).toBeUndefined()
  })

  test('leaves a hard requirement alone', () => {
    const r = { ...finished('Excel', ['Notary license']), atsRequirements: ['Notary license'] }
    expect(applyAnswers(r, [yes('Notary license')], [])).toBe(r)
  })

  test('without a Skills section, counts a skill a bullet names and adds nothing else', () => {
    const r = { ...finished(undefined, ['QuickBooks', 'SAP']), experience: [{ ...resume.experience[0], bullets: ['Billed 40 clients in QuickBooks'] }] }
    const done = applyAnswers(r, [yes('QuickBooks'), yes('SAP')], ['QuickBooks', 'SAP'])
    expect(done.skills).toBeUndefined()
    expect(done).toMatchObject({ atsGaps: ['SAP'], fromAnswers: ['QuickBooks'] })
  })
})
