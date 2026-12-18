import { describe, expect, test } from 'vitest'
import { canPlace, clearsRequirement, coverTies, placeTie, suggestTies, unplaceTie } from './tool-ties'

const RESUME = 'Maya Chen\nBuilt OpenShelf on Supabase with row-level security\nSupabase, Next.js, Vercel'
const POSTING = 'We run PostgreSQL and React on AWS. Terraform is a plus.'
const reply = (...ties: Array<{ i: number; skill: string; via: string }>) => async () => JSON.stringify({ ties })

describe('suggestTies', () => {
  test('returns a tie whose tool is on the resume and whose skill the posting asks for', async () => {
    const ties = await suggestTies(['PostgreSQL', 'Terraform'], RESUME, POSTING, reply({ i: 0, skill: 'PostgreSQL', via: 'Supabase' }))
    expect(ties).toEqual([{ skill: 'PostgreSQL', via: 'Supabase' }])
  })

  test.each([
    ['a tool the resume never names', { i: 0, skill: 'PostgreSQL', via: 'Neon' }],
    ['a skill that is only part of the missing term', { i: 2, skill: 'Salesforce', via: 'Supabase' }],
    ['a skill other than the missing term', { i: 0, skill: 'React', via: 'Next.js' }],
    ['a term that was not asked about', { i: 9, skill: 'React', via: 'Next.js' }],
    ['a tool inside the skill it would prove', { i: 3, skill: 'Microsoft Supabase', via: 'Supabase' }],
    ['a tool named as its own source', { i: 0, skill: 'PostgreSQL', via: 'PostgreSQL' }],
  ])('drops %s', async (_why, tie) => {
    expect(await suggestTies(['PostgreSQL', 'Terraform', 'Salesforce Apex', 'Microsoft Supabase'], RESUME, `${POSTING} Salesforce Apex, Microsoft Supabase`, reply(tie))).toEqual([])
  })

  test('reads the one option named in a missing term that lists several', async () => {
    expect(await suggestTies(['PostgreSQL or MySQL databases'], RESUME, POSTING, reply({ i: 0, skill: 'PostgreSQL', via: 'Supabase' })))
      .toEqual([{ skill: 'PostgreSQL', via: 'Supabase' }])
  })

  test('never offers the whole of an item that lists several', async () => {
    expect(await suggestTies(['PostgreSQL or MySQL'], RESUME, 'PostgreSQL or MySQL', reply({ i: 0, skill: 'PostgreSQL or MySQL', via: 'Supabase' }))).toEqual([])
  })

  test('reads an item returned as the posting worded it', async () => {
    expect(await suggestTies(['PostgreSQL databases'], RESUME, 'PostgreSQL databases', reply({ i: 0, skill: 'PostgreSQL databases', via: 'Supabase' })))
      .toEqual([{ skill: 'PostgreSQL', via: 'Supabase' }])
  })

  test('a slash inside a name is not a choice', () => {
    expect(clearsRequirement('PL/SQL', [{ skill: 'SQL', via: 'dbt' }])).toBe(false)
    expect(clearsRequirement('PL/SQL', [{ skill: 'PL/SQL', via: 'Oracle Forms' }])).toBe(true)
  })

  test('offers a product whose name sits inside its edition on the resume', async () => {
    expect(await suggestTies(['Salesforce'], 'Set up quoting in Salesforce CPQ', 'Salesforce admin', reply({ i: 0, skill: 'Salesforce', via: 'Salesforce CPQ' })))
      .toEqual([{ skill: 'Salesforce', via: 'Salesforce CPQ' }])
    expect(placeTie({ experience: [], skills: 'Salesforce CPQ, Excel' }, { skill: 'Salesforce', via: 'Salesforce CPQ' }).skills).toBe('Salesforce CPQ, Salesforce (via Salesforce CPQ), Excel')
  })

  test('does not ask the model when nothing is missing, and suggests nothing when the call fails', async () => {
    let calls = 0
    expect(await suggestTies([], RESUME, POSTING, async () => { calls++; return '{}' })).toEqual([])
    expect(calls).toBe(0)
    expect(await suggestTies(['PostgreSQL'], RESUME, POSTING, async () => { throw new Error('down') })).toEqual([])
    expect(await suggestTies(['PostgreSQL'], RESUME, POSTING, async () => 'I cannot say')).toEqual([])
  })
})

describe('coverTies', () => {
  const ties = [{ skill: 'PostgreSQL', via: 'Supabase' }]

  test('moves the skill from missing to covered and clears its requirement', () => {
    expect(coverTies({ tier1Covered: ['TypeScript'], tier1Missing: ['PostgreSQL', 'AWS'], tier2Missing: ['Redis'], gatingGaps: ['PostgreSQL: candidate has none', 'Requires a degree'] }, ties))
      .toEqual({ tier1Covered: ['TypeScript', 'PostgreSQL'], tier1Missing: ['AWS'], tier2Covered: [], tier2Missing: ['Redis'], gatingGaps: ['Requires a degree'] })
  })

  test('leaves a longer name and a years requirement missing', () => {
    const km = { tier1Covered: [], tier1Missing: ['PostgreSQL administration', 'PostgreSQL (5+ years)'], tier2Covered: [], tier2Missing: [], gatingGaps: ['PostgreSQL: requires 5yr, candidate ~1yr'] }
    expect(coverTies(km, ties)).toEqual(km)
  })
})

describe('clearsRequirement', () => {
  const ties = [{ skill: 'PostgreSQL', via: 'Supabase' }, { skill: 'Salesforce', via: 'Salesforce CPQ' }]

  test.each(['PostgreSQL', 'PostgreSQL: required, none on resume', 'PostgreSQL or MySQL databases', 'SQL databases (PostgreSQL, MySQL)', 'PostgreSQL/MySQL'])('clears "%s"', (gap) => {
    expect(clearsRequirement(gap, ties)).toBe(true)
  })

  test.each([
    'PostgreSQL: 5+ years', 'PostgreSQL: requires five years, candidate has none', 'PostgreSQL: requires 12 months',
    'Salesforce: Administrator certification required, none on resume', 'Salesforce: advanced user required',
    'Salesforce, HubSpot and Marketo', 'PostgreSQL & Redis', 'PostgreSQL administration',
    'PostgreSQL or MySQL tuning', 'PostgreSQL (query tuning, replication)',
  ])('leaves "%s" missing', (gap) => {
    expect(clearsRequirement(gap, ties)).toBe(false)
  })
})

describe('placeTie and unplaceTie', () => {
  const tie = { skill: 'PostgreSQL', via: 'Supabase' }
  const base = { experience: [{ bullets: ['Built OpenShelf on Supabase', 'Ran the help desk'] }], skills: 'TypeScript, Supabase, Vercel' }
  const { skills: _s, ...noSkills } = base
  const roundTrip = <T extends typeof noSkills>(resume: T) => {
    const placed = placeTie(resume, tie)
    expect(unplaceTie(placed, tie)).toEqual(resume)
    return placed
  }

  test('puts the skill in the skills list beside its tool, and takes it back out', () => {
    expect(roundTrip(base).skills).toBe('TypeScript, Supabase, PostgreSQL (via Supabase), Vercel')
  })

  test('adds nothing when the skills list already names the skill', () => {
    expect(placeTie({ ...base, skills: 'TypeScript, Supabase (PostgreSQL)' }, tie).skills).toBe('TypeScript, Supabase (PostgreSQL)')
  })

  test('keeps grouped skills in their groups', () => {
    expect(roundTrip({ ...base, skills: 'Languages: TypeScript, SQL\nPlatforms: Vercel, Supabase' }).skills)
      .toBe('Languages: TypeScript, SQL\nPlatforms: Vercel, Supabase, PostgreSQL (via Supabase)')
  })

  test('a tool named only in bullets puts the skill in the first group', () => {
    expect(roundTrip({ ...base, skills: 'Development: TypeScript, SQL\nLanguages: English, Spanish' }).skills)
      .toBe('Development: TypeScript, SQL, PostgreSQL (via Supabase)\nLanguages: English, Spanish')
  })

  test('a tool that is only a group label still leaves room for the skill', () => {
    const grouped = { ...base, skills: 'Development: TypeScript\nSupabase: auth, storage' }
    expect(canPlace(grouped, tie)).toBe(true)
    expect(roundTrip(grouped).skills).toBe('Development: TypeScript, PostgreSQL (via Supabase)\nSupabase: auth, storage')
  })

  test('a resume with no skills section names the skill in the bullet that shows the tool', () => {
    const out = roundTrip(noSkills)
    expect(out).not.toHaveProperty('skills')
    expect(out.experience[0].bullets).toEqual(['Built OpenShelf on Supabase (PostgreSQL)', 'Ran the help desk'])
  })

  test('passes over a bullet that writes the tool as a possessive', () => {
    const two = { experience: [{ bullets: ["Moved Supabase's auth to SSO", 'Built OpenShelf on Supabase'] }] }
    expect(roundTrip(two).experience[0].bullets).toEqual(["Moved Supabase's auth to SSO", 'Built OpenShelf on Supabase (PostgreSQL)'])
    expect(canPlace({ experience: [{ bullets: ["Moved Supabase's auth to SSO"] }] }, tie)).toBe(false)
  })

  test("with no skills section and no bullet for the tool, the skill goes in the project's tech line", () => {
    const tech = { experience: [{ bullets: ['Ran the help desk'] }], projects: [{ name: 'OpenShelf', tech: 'React, Supabase', bullets: ['Built it'] }] }
    expect(roundTrip(tech).projects[0].tech).toBe('React, Supabase (PostgreSQL)')
  })
})
