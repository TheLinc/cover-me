import { randomUUID } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  admin, cacheParsedResume, callFunction, clearParsedResume, createUser, deleteUser, JOB, LONG_RESUME_TEXT, mockClaude, mockPosthog, quotaUsedToday, setQuotaUsedToday, setUsage, type TestUser, uploadResume,
} from './helpers'
import { MOCK_PARSED_RESUME, MOCK_REWRITTEN_BULLET, MOCK_TAILOR_DELTA, MOCK_TITLES } from '../mock-anthropic'

type NdjsonEvent =
  | { type: 'start'; roles: number }
  | { type: 'delta'; text: string }
  | { type: 'thinking'; text: string }
  | { type: 'done'; resume: Record<string, unknown>; savedId?: string; jobId?: string }
  | { type: 'error'; error: string }

function sse(text: string): string {
  const events = [
    { type: 'message_start', message: { id: 'msg_mock', type: 'message', role: 'assistant', content: [] } },
    { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
    { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } },
    { type: 'content_block_stop', index: 0 },
    { type: 'message_stop' },
  ]
  return events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('')
}

async function readNdjson(res: Response): Promise<NdjsonEvent[]> {
  const text = await res.text()
  return text.split('\n').filter(Boolean).map((line) => JSON.parse(line))
}

describe('tailor', () => {
  let user: TestUser | undefined

  beforeEach(() => mockClaude.reset())
  afterEach(async () => {
    await deleteUser(user)
    user = undefined
  })

  it('legacy JSON response: merges the delta into the parsed resume and scores it', async () => {
    user = await createUser()
    await uploadResume(user)

    const res = await callFunction('tailor', { token: user.token, body: { job: JOB } })
    expect(res.status).toBe(200)
    const { resume } = await res.json()

    expect(resume.name).toBe(MOCK_PARSED_RESUME.name)
    expect(resume.experience[0].company).toBe('Initech')
    expect(resume.experience[0].dates).toBe(MOCK_PARSED_RESUME.experience[0].dates)
    // The line check flags the invented "4 hours to 40 minutes"; only that
    // bullet is rewritten, the rest of the role is untouched (https://github.com/TheLinc/cover-me/commit/48b8913).
    expect(resume.experience[0].bullets).toEqual([MOCK_REWRITTEN_BULLET, MOCK_TAILOR_DELTA.experience[1].text])
    expect(resume.summary).toBe(MOCK_TAILOR_DELTA.summary)
    expect(resume.otherSections).toEqual(MOCK_PARSED_RESUME.otherSections)
    // They print in the uploaded resume's order (#165), taken from its text
    // rather than the model's wrong one, the written summary first.
    expect(resume.sectionOrder).toEqual(['summary', 'experience', 'other', 'education', 'skills'])
    // Evidence-backed skills: the category label with real evidence stays, the
    // skill whose evidence isn't in the resume is dropped (https://github.com/TheLinc/cover-me/commit/0e9a09c).
    expect(resume.skills).toBe('TypeScript, Postgres, React, Data Pipelines')
    // 2 of 3 tier-1 keywords covered, 1 of 1 tier-2: 70 * 2/3 + 30 = 76.67 → 77 (https://github.com/TheLinc/cover-me/commit/f2256d0)
    expect(resume.atsScore).toBe(77)
    expect(resume.atsGaps).toEqual(['Kafka'])
    // The upload already names TypeScript, Postgres and React, so tailoring
    // gained nothing by word match (#228). The gap list naming Kafka doesn't count.
    expect(resume.atsScoreBefore).toBe(77)
    expect(resume.changes).toEqual({
      reworded: 3,
      bullets: [
        { at: 'Software Engineer, Initech', from: 'Built billing export pipeline', to: MOCK_REWRITTEN_BULLET },
        { at: 'Software Engineer, Initech', from: 'Maintained customer dashboard', to: 'Owned Postgres-backed customer dashboard services' },
        { at: 'Junior Developer, Globex', from: 'Fixed bugs in the web app', to: 'Fixed production bugs across the React web app' },
      ],
      skills: { added: ['Data Pipelines'], removed: [], reordered: false },
      movedUp: 0,
      unchanged: 0,
      trimmed: 0,
      summary: 'added',
      mentions: [],
    })
    expect(await quotaUsedToday(user.id)).toBe(1)
  })

  // #171: what the user typed in the editor is theirs on Regenerate. The mock
  // adds Kafka with evidence the resume lacks, and the line check flags its
  // "4 hours to 40 minutes" bullet; an edited previous that has both keeps them.
  describe('regenerating', () => {
    const typed = MOCK_TAILOR_DELTA.experience[0].text
    const experience = [{ ...MOCK_PARSED_RESUME.experience[0], bullets: [typed, 'Maintained customer dashboard'] }, MOCK_PARSED_RESUME.experience[1]]
    const previous = { ...MOCK_PARSED_RESUME, experience, skills: 'TypeScript, Postgres, React, Kafka', atsGaps: [] }
    const revisionPrompt = async () => (await mockClaude.requests()).map((r) => r.messages[0].content).find((p) => p.includes('THE LAST VERSION YOU WROTE'))
    const regenerate = async (prev: Record<string, unknown>) => {
      user = await createUser()
      await uploadResume(user)
      return (await (await callFunction('tailor', { token: user.token, body: { job: JOB, previous: prev } })).json()).resume
    }

    it('keeps a posting-only skill and a bullet the user wrote in the editor', async () => {
      const resume = await regenerate({ ...previous, editedAt: '2026-11-09T00:00:00Z' })
      expect(resume.skills).toBe('TypeScript, Postgres, React, Data Pipelines, Kafka')
      expect(resume.experience[0].bullets[0]).toBe(typed)
      expect(await revisionPrompt()).toContain('The applicant has edited it')
      // Marked, so the next Regenerate, which starts from this result, trusts it too (#171).
      expect(resume.hasEdits).toBe(true)
      expect(resume.editedAt).toBeUndefined()
    })

    it('a second Regenerate, from a result marked hasEdits, still keeps them', async () => {
      const resume = await regenerate({ ...previous, hasEdits: true })
      expect(resume.skills).toBe('TypeScript, Postgres, React, Data Pipelines, Kafka')
      expect(resume.experience[0].bullets[0]).toBe(typed)
      expect(resume.hasEdits).toBe(true)
    })

    it('keeps a bullet the user added and a title they fixed in the editor', async () => {
      // The mock returns 2 bullets for a role the user grew to 3; a count that
      // doesn't fit keeps the version they saw, not the upload's 2 (#171).
      const added = 'Wrote the on-call runbook'
      const grown = [{ ...MOCK_PARSED_RESUME.experience[0], title: 'Senior Software Engineer', bullets: [...MOCK_PARSED_RESUME.experience[0].bullets, added] }, MOCK_PARSED_RESUME.experience[1]]
      const resume = await regenerate({ ...MOCK_PARSED_RESUME, experience: grown, editedAt: '2026-11-09T00:00:00Z' })
      expect(resume.experience[0].bullets).toEqual(grown[0].bullets)
      expect(resume.experience[0].title).toBe('Senior Software Engineer')
    })

    it('a summary the user deleted stays deleted', async () => {
      const { summary: _s, ...noSummary } = previous as typeof previous & { summary?: string }
      expect((await regenerate({ ...noSummary, editedAt: '2026-11-09T00:00:00Z' })).summary).toBeUndefined()
      expect((await regenerate(noSummary)).summary).toBe(MOCK_TAILOR_DELTA.summary)
    })

    it('a change list sent back with the previous resume never reaches the prompt (#461)', async () => {
      const changes = { reworded: 1, bullets: [{ at: 'Engineer', from: 'Ran Zookeeper', to: 'Ran it' }], movedUp: 0, unchanged: 0, trimmed: 0, mentions: ['Zookeeper'] }
      const resume = await regenerate({ ...previous, editedAt: '2026-11-09T00:00:00Z', changes })
      expect(await revisionPrompt()).not.toContain('Zookeeper')
      expect(resume.changes.mentions).not.toContain('Zookeeper')
    })

    it('an unedited previous is checked as before', async () => {
      const resume = await regenerate({ ...previous, sectionOrder: ['skills', 'experience'] })
      expect(resume.skills).toBe('TypeScript, Postgres, React, Data Pipelines')
      // The order comes from the upload's parse, not the previous resume (#165).
      expect(resume.sectionOrder).toEqual(['summary', 'experience', 'other', 'education', 'skills'])
      expect(resume.experience[0].bullets[0]).toBe(MOCK_REWRITTEN_BULLET)
      expect(await revisionPrompt()).not.toContain('The applicant has edited it')
      expect(resume.hasEdits).toBeUndefined()
    })

    // #197: Regenerate changes wording, not layout or what the user deleted.
    it('keeps the order and the deleted sections of an edited previous, and the prompt never sees their text', async () => {
      const sectionOrder = ['skills', 'other', 'summary', 'experience', 'education']
      const deletedSections = [{ key: 'certifications', index: 5, certifications: ['Deleted cert text'] }]
      const resume = await regenerate({ ...previous, sectionOrder, deletedSections, editedAt: '2026-11-09T00:00:00Z' })
      expect(resume.sectionOrder).toEqual(sectionOrder)
      expect(resume.deletedSections).toEqual(deletedSections)
      const prompt = await revisionPrompt()
      expect(prompt).toContain('THE LAST VERSION YOU WROTE')
      expect(prompt).not.toContain('Deleted cert text')
      expect(prompt).not.toContain('deletedSections')
    })

    it("a term only in an edited previous's gap list is still dropped", async () => {
      const resume = await regenerate({ ...MOCK_PARSED_RESUME, atsGaps: ['Kafka'], atsGapsBeforeEdits: ['Kafka'], editedAt: '2026-11-09T00:00:00Z' })
      expect(resume.skills).toBe('TypeScript, Postgres, React, Data Pipelines')
    })
  })

  it('suggests a missing skill a tool on the resume shows, for the extension to add (#455)', async () => {
    user = await createUser()
    await uploadResume(user)
    await cacheParsedResume(user.id, { ...MOCK_PARSED_RESUME, skills: 'TypeScript, Supabase', linksKept: true })
    const job = { ...JOB, description: 'Acme is hiring an engineer to work in TypeScript and PostgreSQL on AWS.' }
    const tailor = async (skills: string[], fields = '3') => {
      await mockClaude.tailorDelta({
        ...MOCK_TAILOR_DELTA, summary: '', skills: skills.map((skill) => ({ skill })),
        keywordMatch: { tier1Covered: ['TypeScript'], tier1Missing: ['PostgreSQL'], tier2Covered: [], tier2Missing: ['AWS'], gatingGaps: [] },
      })
      const res = await callFunction('tailor', { token: user!.token, body: { job }, headers: { 'X-Resume-Fields': fields } })
      expect(res.status).toBe(200)
      return (await res.json()).resume
    }

    const offered = await tailor(['TypeScript', 'Supabase'])
    expect(offered.toolTies).toEqual([{ skill: 'PostgreSQL', via: 'Supabase', points: 35 }])
    expect(offered.atsGaps).toEqual(['PostgreSQL', 'AWS'])
    expect(offered.skills).toBe('TypeScript, Supabase')

    await mockClaude.reset()
    expect((await tailor(['TypeScript', 'Supabase'], '2')).toolTies).toBeUndefined()
    expect((await mockClaude.requests()).some((r) => r.messages[0].content.startsWith('TOOL TIES'))).toBe(false)
  })

  it('scores an either/or requirement as covered when the resume has the other option', async () => {
    user = await createUser()
    await uploadResume(user)
    // The mock reports Kafka missing; this posting accepts Kafka or Postgres, and the resume has Postgres (#1).
    const job = { ...JOB, description: `${JOB.description} Queue work runs on Kafka or Postgres.` }
    const res = await callFunction('tailor', { token: user.token, body: { job } })
    const { resume } = await res.json()
    expect(resume.atsGaps).toEqual([])
    expect(resume.atsScore).toBe(100)
  })

  it('writes, matches and checks with Sonnet 5.6, each at its own effort and with fallback, and parses with Haiku 5.5', async () => {
    user = await createUser()
    await uploadResume(user)
    await clearParsedResume(user.id)
    await callFunction('tailor', { token: user.token, body: { job: JOB } })

    const requests = await mockClaude.requests()
    const parse = requests.filter((r) => r.messages[0].content.startsWith('You are a resume parser'))
    const sonnet = requests.filter((r) => !r.messages[0].content.startsWith('You are a resume parser'))
    expect(parse.map((r) => r.model)).toEqual(['claude-haiku-5-5'])
    const efforts = Object.fromEntries(sonnet.map((r) => [r.messages[0].content.slice(0, 12), r.output_config]))
    expect(efforts).toEqual({ 'Tailor this ': { effort: 'medium' }, 'RESUME MATCH': { effort: 'low' }, 'RESUME CHECK': { effort: 'low' } })
    for (const r of sonnet) {
      expect(r.model).toBe('claude-sonnet-5-6')
      expect(r.thinking).toEqual(r.stream ? { type: 'adaptive', display: 'titles' } : { type: 'adaptive' })
      expect(r.max_tokens).toBeGreaterThanOrEqual(8000)
      expect(r.fallbacks).toBe('default')
      expect(r.betaHeader).toBe(`server-side-fallback-2026-07-01${r.stream ? ',thinking-display-titles-2026-12-01' : ''}`)
    }
  })

  it('parses the resume once when it has no parsed copy, then reuses the encrypted cache', async () => {
    user = await createUser()
    await uploadResume(user)
    await clearParsedResume(user.id)

    await callFunction('tailor', { token: user.token, body: { job: JOB } })
    const { data } = await admin.from('resumes').select('structured_encrypted').eq('user_id', user.id).single()
    expect(data?.structured_encrypted).toBeTruthy()
    expect(data?.structured_encrypted).not.toContain('Initech')

    await mockClaude.reset()
    await callFunction('tailor', { token: user.token, body: { job: JOB } })
    const prompts = (await mockClaude.requests()).map((r) => r.messages[0].content)
    expect(prompts.some((p) => p.startsWith('You are a resume parser'))).toBe(false)
    expect(prompts.filter((p) => p.startsWith('Tailor this resume'))).toHaveLength(1)
    expect(prompts).toHaveLength(3)
  })

  // A parse as the functions store it now: the order from the text, and the
  // marker of a parse made since #238.
  const CURRENT = { ...MOCK_PARSED_RESUME, sectionOrder: ['summary', 'experience', 'other', 'education', 'skills'], linksKept: true }
  const isParse = (p: string) => p.startsWith('You are a resume parser')
  const prompts = async () => (await mockClaude.requests()).map((r) => r.messages[0].content)

  it.each(['otherSections', 'sectionOrder', 'linksKept'] as const)('parses again, once, a cached parse from before %s', async (field) => {
    user = await createUser()
    await uploadResume(user)
    const { [field]: _f, ...old } = CURRENT

    await cacheParsedResume(user.id, { ...CURRENT, otherSections: [], sectionOrder: [] })
    await mockClaude.reset()
    await callFunction('tailor', { token: user.token, body: { job: JOB } })
    expect((await prompts()).filter(isParse)).toHaveLength(0)

    await cacheParsedResume(user.id, old)
    await mockClaude.reset()
    const res = await callFunction('tailor', { token: user.token, body: { job: JOB } })
    expect((await prompts()).filter(isParse)).toHaveLength(1)
    const { resume } = await res.json()
    expect(resume.otherSections).toEqual(MOCK_PARSED_RESUME.otherSections)
    expect(resume.sectionOrder).toEqual(['summary', 'experience', 'other', 'education', 'skills'])

    await mockClaude.reset()
    await callFunction('tailor', { token: user.token, body: { job: JOB } })
    expect((await prompts()).filter(isParse)).toHaveLength(0)
  })

  it('a cached parse from before the link fix (#238) takes the fresh content and keeps the order the user chose; the marker stays out of the prompt and the resume', async () => {
    user = await createUser()
    await uploadResume(user)
    const { linksKept: _k, ...old } = CURRENT
    const sectionOrder = ['skills', 'other', 'summary', 'experience', 'education']
    await cacheParsedResume(user.id, { ...old, education: [{ ...old.education[0], institution: 'State University of Somewhere' }], sectionOrder })
    await mockClaude.reset()

    const { resume } = await (await callFunction('tailor', { token: user.token, body: { job: JOB } })).json()
    expect(resume.education).toEqual(MOCK_PARSED_RESUME.education)
    expect(resume.sectionOrder).toEqual(sectionOrder)
    expect(resume).not.toHaveProperty('linksKept')
    expect((await prompts()).some((p) => p.includes('linksKept'))).toBe(false)
  })

  it('a parse with parseVersion is current, and the number stays out of the prompt and the resume (#401)', async () => {
    user = await createUser()
    await uploadResume(user)
    await cacheParsedResume(user.id, { ...CURRENT, parseVersion: 1 })
    await mockClaude.reset()
    const { resume } = await (await callFunction('tailor', { token: user.token, body: { job: JOB } })).json()
    expect((await prompts()).filter(isParse)).toHaveLength(0)
    expect(resume).not.toHaveProperty('parseVersion')
    expect((await prompts()).some((p) => p.includes('parseVersion'))).toBe(false)
  })

  it('streams NDJSON start, delta and done events when asked', async () => {
    user = await createUser()
    await uploadResume(user)

    const res = await callFunction('tailor', {
      token: user.token,
      body: { job: JOB },
      headers: { Accept: 'application/x-ndjson' },
    })
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toContain('application/x-ndjson')

    const events = await readNdjson(res)
    expect(events[0]).toEqual({ type: 'start', roles: 2 })
    const deltas = events.filter((e) => e.type === 'delta')
    expect(deltas.length).toBeGreaterThan(1)
    const thinking = events.filter((e) => e.type === 'thinking')
    expect(thinking.map((e) => e.type === 'thinking' && e.text)).toEqual(MOCK_TITLES)
    expect(events.findIndex((e) => e.type === 'thinking')).toBeLessThan(events.findIndex((e) => e.type === 'delta'))
    const done = events.at(-1)
    expect(done?.type).toBe('done')
    if (done?.type === 'done') expect(done.resume.atsScore).toBe(77)
  })

  it('caches its own parse of a full-length resume', async () => {
    user = await createUser()
    await uploadResume(user, LONG_RESUME_TEXT)
    await clearParsedResume(user.id)
    await callFunction('tailor', { token: user.token, body: { job: JOB } })
    const { data } = await admin.from('resumes').select('structured_encrypted').eq('user_id', user.id).single()
    expect(data?.structured_encrypted).toBeTruthy()
  })

  it('refunds when the resume parse call fails', async () => {
    user = await createUser()
    await uploadResume(user)
    await clearParsedResume(user.id)
    await mockClaude.failNext(500)

    const res = await callFunction('tailor', { token: user.token, body: { job: JOB } })
    expect(res.status).toBe(502)
    expect(await quotaUsedToday(user.id)).toBe(0)
  })

  it('tailors from a cached parse without an order when the parse that would add it fails', async () => {
    user = await createUser()
    await uploadResume(user)
    const { sectionOrder: _o, ...old } = MOCK_PARSED_RESUME
    await cacheParsedResume(user.id, old)
    await mockClaude.failNext(500)

    const res = await callFunction('tailor', { token: user.token, body: { job: JOB } })
    expect(res.status).toBe(200)
    const { resume } = await res.json()
    expect(resume.otherSections).toEqual(MOCK_PARSED_RESUME.otherSections)
    expect(resume.sectionOrder).toBeUndefined()
  })

  it('refunds when the tailor call fails', async () => {
    user = await createUser()
    await uploadResume(user)
    // The upload already parsed the resume, so the next Claude call is the tailor itself (#26).
    await mockClaude.failNext(529)

    const res = await callFunction('tailor', {
      token: user.token,
      body: { job: JOB },
      headers: { Accept: 'application/x-ndjson' },
    })
    expect(res.status).toBe(200)
    expect(await readNdjson(res)).toEqual([{ type: 'error', error: 'AI generation failed. Please try again.' }])
    expect(await quotaUsedToday(user.id)).toBe(0)
  })

  it('streams before an uncached parse finishes, so a slow parse never holds back the response', async () => {
    user = await createUser()
    await uploadResume(user)
    await clearParsedResume(user.id)
    await mockClaude.delayNext(5000) // the parse (#31)

    const started = Date.now()
    const res = await callFunction('tailor', { token: user.token, body: { job: JOB }, headers: { Accept: 'application/x-ndjson' } })
    expect(Date.now() - started).toBeLessThan(4000)
    expect(res.headers.get('content-type')).toContain('application/x-ndjson')
    const events = await readNdjson(res)
    expect(events[0]).toEqual({ type: 'start', roles: 2 })
    expect(events.at(-1)?.type).toBe('done')
  })

  it('streams an error and refunds when the parse fails inside the stream', async () => {
    user = await createUser()
    await uploadResume(user)
    await clearParsedResume(user.id)
    await mockClaude.failNext(500)

    const res = await callFunction('tailor', { token: user.token, body: { job: JOB }, headers: { Accept: 'application/x-ndjson' } })
    expect(await readNdjson(res)).toEqual([{ type: 'error', error: 'Could not process your resume. Please try again.' }])
    expect(await quotaUsedToday(user.id)).toBe(0)
  })

  it('saves the tailored resume and ATS score for Pro users', async () => {
    user = await createUser('hosted_pro')
    await uploadResume(user)

    const res = await callFunction('tailor', { token: user.token, body: { job: JOB } })
    expect(res.status).toBe(200)

    const { data } = await admin.from('tailored_resumes').select('ats_score, ats_gaps, job_application_id').eq('user_id', user.id)
    expect(data).toHaveLength(1)
    expect(data?.[0].ats_score).toBe(77)
    expect(data?.[0].ats_gaps).toEqual(['Kafka'])
    expect(data?.[0].job_application_id).toBeTruthy()
  })

  it("a Pro tailor keeps the source resume's name and upload date with its copy, not in the answer (#401)", async () => {
    user = await createUser('hosted_pro')
    const res0 = await callFunction('resume', { token: user.token, body: { text: LONG_RESUME_TEXT, filename: 'Pat Resume.pdf', uploadedAt: '2026-11-20T15:00:00.000Z' } })
    expect(res0.status).toBe(200)
    const { resume } = await (await callFunction('tailor', { token: user.token, body: { job: JOB } })).json()
    expect(resume).not.toHaveProperty('source')
    const { applications } = await (await callFunction('applications', { token: user.token })).json()
    const saved = applications[0].tailoredResumes[0].resume
    expect(saved.source.filename).toBe('Pat Resume.pdf')
    expect(Date.parse(saved.source.uploadedAt)).toBe(Date.parse('2026-11-20T15:00:00.000Z'))
  })

  // "Data" passes the headline guard on "database" (#190), so only the flag keeps it out of the counts (#608).
  it("a Word file with no title line keeps the resume's own title in the result, its counts and the Pro copy (#608)", async () => {
    user = await createUser('hosted_pro')
    await uploadResume(user)
    const [first, second] = MOCK_PARSED_RESUME.experience
    await cacheParsedResume(user.id, { ...MOCK_PARSED_RESUME, headline: 'Web developer', experience: [{ ...first, bullets: ['Built the billing database', ...first.bullets.slice(1)] }, second], linksKept: true, parseVersion: 1 })
    const km = MOCK_TAILOR_DELTA.keywordMatch
    const tailor = async (keepHeadline: boolean) => {
      await mockClaude.tailorDelta({ ...MOCK_TAILOR_DELTA, summary: 'Software engineer building billing services in TypeScript and Postgres.', skills: ['TypeScript', 'Postgres', 'React'], headline: 'Software Engineer, Data', keywordMatch: { ...km, tier1Covered: [...km.tier1Covered, 'Data'] } })
      const res = await callFunction('tailor', { token: user!.token, body: { job: JOB, layout: 'yours', fellBack: false, sourceHash: 'f'.repeat(64), keepHeadline } })
      expect(res.status).toBe(200)
      return res.json()
    }

    const retitled = (await tailor(false)).resume
    expect(retitled.headline).toBe('Software Engineer, Data')
    expect(retitled.changes.mentions).toContain('Data')

    const { resume, savedId } = await tailor(true)
    expect(resume.headline).toBe('Web developer')
    expect(resume.changes.headline).toBeUndefined()
    expect(resume.changes.mentions).not.toContain('Data')
    expect(resume.atsScoreBefore).toBeGreaterThan(retitled.atsScoreBefore)
    const { applications } = await (await callFunction('applications', { token: user.token })).json()
    const saved = applications[0].tailoredResumes.find((t: { id: string }) => t.id === savedId).resume
    expect(saved.headline).toBe('Web developer')
    expect(saved.changes.headline).toBeUndefined()
    expect(saved.changes.mentions).not.toContain('Data')
  })

  it("tailored in the user's Word file: the hash goes on the result and the Pro copy, and the run is counted", async () => {
    user = await createUser('hosted_pro')
    await uploadResume(user)
    const sourceHash = 'f'.repeat(64)

    const res = await callFunction('tailor', { token: user.token, body: { job: JOB, trim: true, layout: 'yours', fellBack: false, sourceHash } })
    expect((await res.json()).resume.sourceHash).toBe(sourceHash)
    const { data } = await admin.from('tailored_resumes').select('source_hash').eq('user_id', user.id)
    expect(data?.[0].source_hash).toBe(sourceHash)

    expect(await mockPosthog.eventsFor('tailor_run', user.id)).toEqual([{
      api_key: 'phc_mock',
      event: 'tailor_run',
      distinct_id: user.id,
      properties: {
        tier: 'hosted_pro', compact: false, includeSummary: true, layout: 'yours', fellBack: false,
        regenerate: false, hasContext: false, $process_person_profile: false, $geoip_disable: true,
      },
    }])
  })

  it('counts a regenerate with added context as flags, never the context or the previous resume', async () => {
    user = await createUser()
    await uploadResume(user)
    const first = await (await callFunction('tailor', { token: user.token, body: { job: JOB } })).json()
    const context = 'Led the Kafka migration at Initech'

    const res = await callFunction('tailor', { token: user.token, body: { job: JOB, supplemental: context, previous: first.resume } })
    expect(res.status).toBe(200)
    // Both runs' counts arrive after their responses, in either order (#168).
    const events = await mockPosthog.eventsFor('tailor_run', user.id, (e) => e.some((x) => x.properties.regenerate === true))
    const regenerate = events.find((e) => e.properties.regenerate === true)
    expect(regenerate?.properties).toMatchObject({ regenerate: true, hasContext: true, tier: 'hosted_free' })
    expect(JSON.stringify(events)).not.toContain('Kafka')
    expect(JSON.stringify(events)).not.toContain('Initech')
  })

  it('an account that opted out of usage counts sends nothing to PostHog', async () => {
    user = await createUser()
    await uploadResume(user)
    await admin.from('users').update({ usage_counts_opted_out_at: new Date().toISOString() }).eq('id', user.id)

    const res = await callFunction('tailor', { token: user.token, body: { job: JOB } })
    expect(res.status).toBe(200)
    expect(await mockPosthog.eventsFor('tailor_run', user.id)).toEqual([])
  })

  it('a Pro account gets the template it last picked on the result and the saved copy (#119)', async () => {
    user = await createUser('hosted_pro')
    await uploadResume(user)
    const res = await callFunction('tailor', { token: user.token, body: { job: JOB, template: 'modern', accent: '#0F766E' } })
    expect((await res.json()).resume).toMatchObject({ template: 'modern', accent: '#0F766E' })
    const detail = await (await callFunction('applications', { token: user.token })).json()
    expect(detail.applications[0].tailoredResumes[0].resume).toMatchObject({ template: 'modern', accent: '#0F766E' })
  })

  it.each([
    ['a free account', 'hosted_free', 'modern'],
    ['an unknown template', 'hosted_pro', 'retro'],
  ] as const)('%s gets no template, so the resume prints as Classic (#119)', async (_, tier, template) => {
    user = await createUser(tier)
    await uploadResume(user)
    const res = await callFunction('tailor', { token: user.token, body: { job: JOB, template, accent: '#0F766E' } })
    const { resume } = await res.json()
    expect(resume).not.toHaveProperty('template')
    if (tier === 'hosted_free') expect(resume).not.toHaveProperty('accent')
  })

  it('an accent that is not a #RRGGBB colour is dropped (#119)', async () => {
    user = await createUser('hosted_pro')
    await uploadResume(user)
    const res = await callFunction('tailor', { token: user.token, body: { job: JOB, template: 'modern', accent: 'url(javascript:x)' } })
    expect((await res.json()).resume).not.toHaveProperty('accent')
  })

  it('a run that fell back to the Cover Me layout keeps no hash', async () => {
    user = await createUser('hosted_pro')
    await uploadResume(user)
    const res = await callFunction('tailor', { token: user.token, body: { job: JOB, layout: 'yours', fellBack: true, sourceHash: 'f'.repeat(64) } })
    expect((await res.json()).resume.sourceHash).toBeUndefined()
    const { data } = await admin.from('tailored_resumes').select('source_hash').eq('user_id', user.id)
    expect(data?.[0].source_hash).toBeNull()
  })

  it("puts a free account's job on the board, but keeps its resume out of the account", async () => {
    user = await createUser()
    await uploadResume(user)
    await callFunction('tailor', { token: user.token, body: { job: JOB } })

    const res = await callFunction('applications', { token: user.token, query: { summary: '1' } })
    const { applications } = await res.json()
    expect(applications).toHaveLength(1)
    expect(applications[0]).toMatchObject({ title: JOB.title, url: JOB.url, stage: 'applied', tailoredResumes: [] })
    const { data } = await admin.from('tailored_resumes').select('id').eq('user_id', user.id)
    expect(data).toHaveLength(0)
  })

  it('refuses past the free weekly allowance', async () => {
    user = await createUser()
    await uploadResume(user)
    await setUsage(user.id, [{ daysAgo: 40, count: 10 }, { daysAgo: 0, count: 5 }])
    const res = await callFunction('tailor', { token: user.token, body: { job: JOB } })
    expect(res.status).toBe(429)
    expect((await res.json()).error).toContain("You've used this week's 5 free generations")
    expect(await mockClaude.requests()).toHaveLength(0)
  })

  it('applies the Pro fair-use cap of 25 a day', async () => {
    user = await createUser('hosted_pro')
    await uploadResume(user)
    await setQuotaUsedToday(user.id, 25)
    const res = await callFunction('tailor', { token: user.token, body: { job: JOB } })
    expect(res.status).toBe(429)
    expect((await res.json()).error).toContain("Pro's fair-use limit of 25 generations today")
  })

  async function hangUpAfter(user: TestUser, marker: string): Promise<void> {
    const abort = new AbortController()
    const res = await callFunction('tailor', {
      token: user.token, body: { job: JOB }, headers: { Accept: 'application/x-ndjson' }, signal: abort.signal,
    })
    const reader = res.body!.getReader()
    const decoder = new TextDecoder()
    let seen = ''
    while (!seen.includes(marker)) {
      const { value, done } = await reader.read()
      if (done) break
      seen += decoder.decode(value, { stream: true })
    }
    expect(seen).toContain(marker)
    abort.abort()
  }

  // Disconnecting must not refund: otherwise a script could read the deltas,
  // drop the connection before "done", and tailor for free indefinitely (#10).
  it('a cancel mid-stream keeps the charge, makes no more model calls and saves nothing', async () => {
    user = await createUser('hosted_pro')
    await uploadResume(user)
    await mockClaude.reset()
    await mockClaude.streamPause(3000)
    await hangUpAfter(user, '"type":"delta"')
    await new Promise((r) => setTimeout(r, 6000))
    // The write and the match beside it; never the check (#653).
    expect(await mockClaude.requests()).toHaveLength(2)
    expect(await quotaUsedToday(user.id)).toBe(1)
    expect((await admin.from('tailored_resumes').select('id').eq('user_id', user.id)).data).toEqual([])
    expect((await admin.from('job_applications').select('id').eq('user_id', user.id)).data).toEqual([])
  })

  it('a cancel while the resume is still being read keeps the charge and makes no more model calls', async () => {
    user = await createUser()
    await uploadResume(user)
    await clearParsedResume(user.id)
    await mockClaude.reset()
    await mockClaude.delayNext(3000)
    await hangUpAfter(user, '\n')
    await new Promise((r) => setTimeout(r, 6000))
    expect(await mockClaude.requests()).toHaveLength(1)
    expect(await quotaUsedToday(user.id)).toBe(1)
  })

  it('a cancel while the checks run keeps the charge and saves nothing', async () => {
    user = await createUser('hosted_pro')
    await uploadResume(user)
    await mockClaude.reset()
    await mockClaude.delayNext(3000, 2)
    const abort = new AbortController()
    await callFunction('tailor', { token: user.token, body: { job: JOB }, headers: { Accept: 'application/x-ndjson' }, signal: abort.signal })
    await vi.waitFor(async () => expect(await mockClaude.requests()).toHaveLength(3), { timeout: 10_000, interval: 100 })
    abort.abort()
    await new Promise((r) => setTimeout(r, 6000))
    expect(await quotaUsedToday(user.id)).toBe(1)
    expect((await admin.from('tailored_resumes').select('id').eq('user_id', user.id)).data).toEqual([])
    expect((await admin.from('job_applications').select('id').eq('user_id', user.id)).data).toEqual([])
  })

  it('a cancel before the model replies keeps the charge and makes no more model calls', async () => {
    user = await createUser()
    await uploadResume(user)
    await mockClaude.reset()
    await mockClaude.delayNext(3000)
    await hangUpAfter(user, '\n')
    await new Promise((r) => setTimeout(r, 6000))
    expect(await mockClaude.requests()).toHaveLength(1)
    expect(await quotaUsedToday(user.id)).toBe(1)
  })

  // A bad request is rejected before anything is charged, so it gets its real
  // error even when the allowance is used up (#10).
  it('rejects an invalid request with 400 before checking the allowance', async () => {
    user = await createUser()
    await uploadResume(user)
    await setUsage(user.id, [{ daysAgo: 40, count: 10 }, { daysAgo: 0, count: 5 }])
    const res = await callFunction('tailor', { token: user.token, body: { job: { title: 'Engineer' } } })
    expect(res.status).toBe(400)
    expect(await quotaUsedToday(user.id)).toBe(5)
  })

  it('rejects a job description that is not text before charging or calling Claude', async () => {
    user = await createUser()
    await uploadResume(user)
    const res = await callFunction('tailor', {
      token: user.token, body: { job: { ...JOB, description: [JOB.description] } }, headers: { Accept: 'application/x-ndjson' },
    })
    expect(res.status).toBe(400)
    expect(await quotaUsedToday(user.id)).toBe(0)
    expect(await mockClaude.requests()).toHaveLength(0)
  })

  it('keeps the charge when the streamed reply fails after its text went out', async () => {
    user = await createUser()
    await uploadResume(user)
    await mockClaude.replyNext(sse('{"summary": "Software engineer'))
    const res = await callFunction('tailor', { token: user.token, body: { job: JOB }, headers: { Accept: 'application/x-ndjson' } })
    const events = await readNdjson(res)
    expect(events.map((e) => e.type)).toEqual(['start', 'delta', 'delta', 'error'])
    expect(await quotaUsedToday(user.id)).toBe(1)
  })

  it('rejects an oversized previous resume or body before charging', async () => {
    user = await createUser()
    await uploadResume(user)
    const previous = { summary: 'x'.repeat(50_001), experience: [] }
    expect((await callFunction('tailor', { token: user.token, body: { job: JOB, previous } })).status).toBe(400)
    expect((await callFunction('tailor', { token: user.token, body: { job: JOB, supplemental: 'x'.repeat(1_000_001) } })).status).toBe(413)
    expect(await quotaUsedToday(user.id)).toBe(0)
  })

  it('keeps the charge when the stream is declined with no text', async () => {
    user = await createUser()
    await uploadResume(user)
    const events = [
      { type: 'message_start', message: { id: 'msg_mock', type: 'message', role: 'assistant', content: [] } },
      { type: 'message_delta', delta: { stop_reason: 'refusal' } },
      { type: 'message_stop' },
    ]
    await mockClaude.replyNext(events.map((e) => `event: ${e.type}
data: ${JSON.stringify(e)}

`).join(''))
    const res = await callFunction('tailor', { token: user.token, body: { job: JOB }, headers: { Accept: 'application/x-ndjson' } })
    expect((await readNdjson(res)).at(-1)?.type).toBe('error')
    expect(await quotaUsedToday(user.id)).toBe(1)
  })

  it('refunds a stream that errors before any text', async () => {
    user = await createUser()
    await uploadResume(user)
    const events = [
      { type: 'message_start', message: { id: 'msg_mock', type: 'message', role: 'assistant', content: [] } },
      { type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } },
    ]
    await mockClaude.replyNext(events.map((e) => `event: ${e.type}
data: ${JSON.stringify(e)}

`).join(''))
    const res = await callFunction('tailor', { token: user.token, body: { job: JOB }, headers: { Accept: 'application/x-ndjson' } })
    expect((await readNdjson(res)).at(-1)?.type).toBe('error')
    expect(await quotaUsedToday(user.id)).toBe(0)
  })

  it('refunds a stream that answers 200 with no message in it', async () => {
    user = await createUser()
    await uploadResume(user)
    await mockClaude.replyNext('')
    const res = await callFunction('tailor', { token: user.token, body: { job: JOB }, headers: { Accept: 'application/x-ndjson' } })
    expect((await readNdjson(res)).at(-1)?.type).toBe('error')
    expect(await quotaUsedToday(user.id)).toBe(0)
  })

  it('keeps the charge when the resume parse reply is not a resume', async () => {
    user = await createUser()
    await uploadResume(user)
    await clearParsedResume(user.id)
    await mockClaude.replyNext(JSON.stringify({ type: 'message', role: 'assistant', content: [{ type: 'text', text: 'Sorry, I cannot help.' }], stop_reason: 'end_turn' }))
    const res = await callFunction('tailor', { token: user.token, body: { job: JOB } })
    expect(res.status).toBe(502)
    expect(await quotaUsedToday(user.id)).toBe(1)
  })

  it('reads no more of the posting than the prompt does', async () => {
    user = await createUser()
    await uploadResume(user)
    const word = (n: number) => {
      let w = 'Q'
      for (let k = 0; k < 4; k++, n = Math.floor(n / 26)) w += String.fromCharCode(97 + (n % 26))
      return w
    }
    const posting = (n: number) => {
      let out = 'Platform Engineer. '
      for (let i = 0; out.length < n; i++) out += `and ${word(i)} `
      return out.slice(0, n)
    }
    const timed = async (description: string) => {
      const started = Date.now()
      const res = await callFunction('tailor', { token: user!.token, body: { job: { ...JOB, description } } })
      expect(res.status).toBe(200)
      await res.json()
      return Date.now() - started
    }
    const capped = await timed(posting(15_000))
    const long = await timed(posting(160_000))
    expect(long).toBeLessThan(capped + 1_500)
  })

  // A dropped connection to Anthropic (not an HTTP error) must refund too (#10).
  it('refunds when the connection to Claude drops', async () => {
    user = await createUser()
    await uploadResume(user)
    await mockClaude.dropNextStream()
    const res = await callFunction('tailor', { token: user.token, body: { job: JOB } })
    expect(res.status).toBe(502)
    expect(await quotaUsedToday(user.id)).toBe(0)
  })

  it('stores the Pro copy under the local ID and returns it as savedId', async () => {
    user = await createUser('hosted_pro')
    await uploadResume(user)
    const localId = randomUUID()
    const res = await callFunction('tailor', { token: user.token, body: { job: JOB, localId } })
    expect((await res.json()).savedId).toBe(localId)
    const { data } = await admin.from('tailored_resumes').select('id').eq('user_id', user.id)
    expect(data?.map((r) => r.id)).toEqual([localId])
  })

  it('streams savedId in the done event', async () => {
    user = await createUser('hosted_pro')
    await uploadResume(user)
    const localId = randomUUID()
    const res = await callFunction('tailor', { token: user.token, body: { job: JOB, localId }, headers: { Accept: 'application/x-ndjson' } })
    const done = (await readNdjson(res)).at(-1)
    expect(done?.type === 'done' && done.savedId).toBe(localId)
  })

  it.each([['streamed', 'application/x-ndjson'], ['plain', 'application/json']])('a free account gets the ID of the job it saved, %s (#682)', async (_, Accept) => {
    user = await createUser()
    await uploadResume(user)
    const res = await callFunction('tailor', { token: user.token, body: { job: JOB }, headers: { Accept } })
    const body = Accept === 'application/json' ? await res.json() : (await readNdjson(res)).at(-1)
    const { data } = await admin.from('job_applications').select('id').eq('user_id', user.id)
    expect(data?.map((r) => r.id)).toEqual([body.jobId])
  })

  it("without a local ID, savedId is the stored row's ID (1.2.0 sends none)", async () => {
    user = await createUser('hosted_pro')
    await uploadResume(user)
    const body = await (await callFunction('tailor', { token: user.token, body: { job: JOB } })).json()
    const { data } = await admin.from('tailored_resumes').select('id').eq('user_id', user.id)
    expect(data?.map((r) => r.id)).toEqual([body.savedId])
  })

  it('a local ID that belongs to another account saves nothing and returns no savedId', async () => {
    const other = await createUser('hosted_pro')
    try {
      await uploadResume(other)
      const localId = randomUUID()
      await callFunction('tailor', { token: other.token, body: { job: JOB, localId } })
      user = await createUser('hosted_pro')
      await uploadResume(user)
      const body = await (await callFunction('tailor', { token: user.token, body: { job: JOB, localId } })).json()
      expect(body.savedId).toBeUndefined()
      const { data } = await admin.from('tailored_resumes').select('user_id').eq('id', localId).single()
      expect(data?.user_id).toBe(other.id)
    } finally {
      await deleteUser(other)
    }
  })

  it('free accounts get no savedId', async () => {
    user = await createUser()
    await uploadResume(user)
    const body = await (await callFunction('tailor', { token: user.token, body: { job: JOB, localId: randomUUID() } })).json()
    expect(body.savedId).toBeUndefined()
  })
})

describe('long master resumes', () => {
  let user: TestUser | undefined
  const RESULT = 'Cut nightly export run time from 40 to 25 minutes by batching writes'
  const role = (title: string, company: string, n: number, first?: string) => ({
    title, company, location: 'Remote', dates: '2020 – 2022',
    bullets: [...(first ? [first] : []), ...Array.from({ length: n - (first ? 1 : 0) }, (_, i) => `${company} bullet ${i + 1} about services`)],
  })
  const long = {
    ...MOCK_PARSED_RESUME,
    headline: 'Backend Engineer',
    experience: [role('Backend Engineer', 'Initech', 15, RESULT), role('Backend Engineer', 'Globex', 15), role('Developer', 'Umbrella', 15)],
    projects: [{ name: 'tidewatch', link: 'github.com/x/tidewatch', tech: 'Go, SQLite', bullets: ['Uptime monitor', 'Slack alerts'] }],
    otherSections: [{ heading: 'Open Source', lines: ['Speaker, GopherCon 2024'], entries: [{ name: 'pg-outbox', subtitle: 'Creator', link: 'github.com/x/pg-outbox', bullets: ['Outbox library for Postgres'] }, { name: '', subtitle: 'Maintainer', bullets: ['An entry with no name'] }] }],
    sectionOrder: ['summary', 'experience', 'projects', 'other', 'education', 'skills'],
    linksKept: true,
  }
  const NEW_FIELDS = { 'X-Resume-Fields': '2' }
  // The model's ranking: 9 rewritten bullets for the latest role, its measured result not among them (#190).
  const ranked = { ...MOCK_TAILOR_DELTA, headline: 'Site Reliability Engineer', experience: [9, 3, 2].flatMap((n, job) => Array.from({ length: n }, (_, i) => ({ job, text: `Ranked bullet ${i + 1} about services` }))) }
  const tailor = async (body: Record<string, unknown>, headers: Record<string, string> = NEW_FIELDS) => {
    await mockClaude.tailorDelta(ranked)
    const res = await callFunction('tailor', { token: user!.token, headers, body: { job: JOB, ...body } })
    expect(res.status).toBe(200)
    return (await res.json()).resume
  }

  beforeEach(async () => {
    await mockClaude.reset()
    user = await createUser()
    await uploadResume(user)
    await cacheParsedResume(user.id, long)
  })
  afterEach(async () => {
    await deleteUser(user)
    user = undefined
  })

  // Store builds from before #653 still send the "Cut what doesn't fit this job" switch (#653).
  it.each([true, false, undefined])('keeps the lines the writer chose and leaves out skills with nothing for the job, whatever an older build sends for trim: %s', async (trim) => {
    await cacheParsedResume(user!.id, { ...long, skills: 'TypeScript, Postgres, React, Docker, Jira' })
    const resume = await tailor({ trim })
    expect(resume.experience.map((e: { bullets: string[] }) => e.bullets.length)).toEqual([9, 3, 2])
    expect(resume.projects[0].bullets).toHaveLength(2)
    expect(resume.skills).toBe('TypeScript, Postgres, React, Data Pipelines')
  })

  it('a result the check brings back joins the job it came from', async () => {
    const few = { ...ranked, experience: [{ job: 0, text: 'Batched export work', from: [1] }] }
    await mockClaude.tailorDelta(few)
    await mockClaude.checkReply({ fixes: [], dropSkills: [], restore: [{ line: 'e0x0', text: RESULT }] })
    const { resume } = await (await callFunction('tailor', { token: user!.token, headers: NEW_FIELDS, body: { job: JOB } })).json()
    expect(resume.experience[0].bullets).toEqual(['Batched export work', RESULT])
  })

  it('Regenerate starts from the upload again, so nothing is cut twice', async () => {
    const first = await tailor({})
    const again = await tailor({ previous: first })
    expect(again.experience.map((e: { bullets: string[] }) => e.bullets.length)).toEqual([9, 3, 2])
  })

  it("the posting's title, never held, goes back to the candidate's headline", async () => {
    expect((await tailor({})).headline).toBe('Backend Engineer')
  })

  it('a client that asks gets the new fields; one that does not gets them folded into the old ones', async () => {
    const current = await tailor({}, NEW_FIELDS)
    expect(current.projects[0]).toMatchObject({ name: 'tidewatch', link: 'github.com/x/tidewatch', tech: 'Go, SQLite' })
    expect(current.otherSections[0].entries[0].name).toBe('pg-outbox')

    const older = await tailor({}, {})
    expect(older.projects[0]).toEqual({ name: 'tidewatch | Go, SQLite | github.com/x/tidewatch', bullets: current.projects[0].bullets })
    expect(older.otherSections[0]).toEqual({
      heading: 'Open Source',
      lines: ['pg-outbox | Creator | github.com/x/pg-outbox', 'Outbox library for Postgres', 'Speaker, GopherCon 2024'],
    })
  })

  it('a store build that would save headings and left-off jobs back wrongly gets neither (#653)', async () => {
    const jobs = [['2024', 7], ['2022', 2], ['2020', 2]].map(([year, n]) => ({ title: 'Clerk', company: 'Initech', location: '', dates: `Jan ${year} – Dec ${year}`, bullets: Array.from({ length: Number(n) }, (_, i) => `Filed report ${year}-${i}`) }))
    await cacheParsedResume(user!.id, { ...long, experience: jobs, projects: [] })
    const get = async (fields: string) => {
      await mockClaude.tailorDelta({ ...MOCK_TAILOR_DELTA, summary: '', studentJobs: [2], experience: [
        { job: 0, text: 'Filed two reports a day', from: [0, 1], heading: 'Reports' },
        ...jobs[0].bullets.slice(2).map((text, i) => ({ job: 0, text, from: [i + 2], ...(i === 2 && { heading: 'Records' }) })),
        { job: 1, text: jobs[1].bullets[0], from: [0] },
      ] })
      return (await (await callFunction('tailor', { token: user!.token, headers: { 'X-Resume-Fields': fields }, body: { job: JOB } })).json()).resume
    }
    const current = await get('4')
    expect(current.experience[0].groups).toEqual([{ heading: 'Reports', at: 0 }, { heading: 'Records', at: 3 }])
    expect(current.experience[2]).toMatchObject({ bullets: [], hidden: true })
    const store = await get('3')
    expect(JSON.stringify(store.experience)).not.toMatch(/"groups"|"hidden"/)
    expect(store.experience.map((e: { bullets: string[] }) => e.bullets.length)).toEqual([6, 1, 0])
    expect(store.changes.bullets.find((b: { to?: string }) => b.to === 'Filed two reports a day').from).toBe('Filed report 2024-0; Filed report 2024-1')
  })

  it('a later fields version gets the new fields too', async () => {
    const later = await tailor({}, { 'X-Resume-Fields': '3' })
    expect(later.projects[0]).toMatchObject({ link: 'github.com/x/tidewatch', tech: 'Go, SQLite' })
    expect(later.otherSections[0].entries[0].name).toBe('pg-outbox')
  })
})
