import { describe, expect, test } from 'vitest'
import { canPlace, clearsRequirement, confirmedTies, coverTies, placeTie, sourceTies, suggestTies, tieLine, withoutStaleTies } from './tool-ties'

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
    const cpq = { experience: [], skills: 'Salesforce CPQ, Excel' }
    expect(withoutStaleTies('Has: Salesforce (via Salesforce CPQ)', cpq.skills)).toBe('Has: Salesforce (via Salesforce CPQ)')
    expect(sourceTies(cpq, cpq, [{ skill: 'Salesforce', via: 'Salesforce CPQ' }], 'Salesforce CPQ, Excel', 'Salesforce').skills).toBe('Salesforce CPQ, Salesforce (via Salesforce CPQ), Excel')
  })

  test('does not ask the model when nothing is missing, and suggests nothing when the call fails', async () => {
    let calls = 0
    expect(await suggestTies([], RESUME, POSTING, async () => { calls++; return '{}' })).toEqual([])
    expect(calls).toBe(0)
    expect(await suggestTies(['PostgreSQL'], RESUME, POSTING, async () => { throw new Error('down') })).toEqual([])
    expect(await suggestTies(['PostgreSQL'], RESUME, POSTING, async () => 'I cannot say')).toEqual([])
  })
})

describe('saved ties', () => {
  const context = 'I led the chess club.\nHas: PostgreSQL (via Supabase)\nHas: PMP'

  test('a confirmed tie is one line of About you, and reads back', () => {
    expect(tieLine({ skill: 'PostgreSQL', via: 'Supabase' })).toBe('Has: PostgreSQL (via Supabase)')
    expect(confirmedTies(context)).toEqual([{ skill: 'PostgreSQL', via: 'Supabase' }])
    expect(confirmedTies(undefined)).toEqual([])
  })

  test('a tie is left out once the resume no longer names its tool', () => {
    expect(withoutStaleTies(context, RESUME)).toBe(context)
    expect(withoutStaleTies(context, 'Built a shop on Firebase')).toBe('I led the chess club.\nHas: PMP')
  })

  test('a tie is left out when the resume or the rest of the note names the skill itself', () => {
    expect(withoutStaleTies(context, `${RESUME}\nPostgreSQL`)).toBe('I led the chess club.\nHas: PMP')
    expect(withoutStaleTies('Has: PostgreSQL (via Supabase)\nI also ran the PostgreSQL backups.', RESUME)).toBe('I also ran the PostgreSQL backups.')
  })

  test('an everyday word does not name a skill spelled like it', () => {
    const go = 'Has: Go (via Gin)'
    expect(withoutStaleTies(go, 'Wrote the go-to-market site in Gin')).toBe(go)
  })

  test('a tool name the PDF text wrapped over two lines still counts as on the resume', () => {
    const cpq = 'Has: Salesforce (via Salesforce CPQ)'
    expect(withoutStaleTies(cpq, 'Quotes in Salesforce\nCPQ')).toBe(cpq)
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

describe('sourceTies', () => {
  const tie = { skill: 'PostgreSQL', via: 'Supabase' }
  const base = { experience: [{ bullets: ['Built OpenShelf on Supabase', 'Ran the help desk'] }], summary: '', skills: 'TypeScript, Supabase, Vercel' }
  const run = (resume: Partial<typeof base>, ties = [tie], own = base) => sourceTies({ ...base, ...resume }, own, ties, RESUME, POSTING)

  test('puts a confirmed skill in the skills list, beside its tool', () => {
    expect(run({}).skills).toBe('TypeScript, Supabase, PostgreSQL (via Supabase), Vercel')
  })

  test('adds the source to a skill written without it, once', () => {
    expect(run({ skills: 'PostgreSQL, TypeScript, Supabase' }).skills).toBe('PostgreSQL (via Supabase), TypeScript, Supabase')
    expect(run({ skills: 'PostgreSQL (via Supabase), TypeScript, PostgreSQL' }).skills).toBe('PostgreSQL (via Supabase), TypeScript')
    expect(run({ skills: 'TypeScript, Supabase (PostgreSQL)' }).skills).toBe('TypeScript, Supabase (PostgreSQL)')
  })

  test('keeps grouped skills in their groups', () => {
    expect(run({ skills: 'Languages: TypeScript, SQL\nPlatforms: Vercel, Supabase' }).skills)
      .toBe('Languages: TypeScript, SQL\nPlatforms: Vercel, Supabase, PostgreSQL (via Supabase)')
  })

  test('a resume with no skills section names the skill in the bullet that shows the tool', () => {
    const { skills: _s, ...noSkills } = base
    const out = sourceTies(noSkills, noSkills, [tie], RESUME, POSTING)
    expect(out).not.toHaveProperty('skills')
    expect(out.experience[0].bullets).toEqual(['Built OpenShelf on Supabase (PostgreSQL)', 'Ran the help desk'])
  })

  test('passes over a bullet that writes the tool as a possessive', () => {
    const { skills: _s, ...noSkills } = base
    const two = { ...noSkills, experience: [{ bullets: ["Moved Supabase's auth to SSO", 'Built OpenShelf on Supabase'] }] }
    expect(sourceTies(two, two, [tie], RESUME, POSTING).experience[0].bullets).toEqual(["Moved Supabase's auth to SSO", 'Built OpenShelf on Supabase (PostgreSQL)'])
  })

  test('a tool named only in bullets puts the skill in the first group', () => {
    expect(run({ skills: 'Development: TypeScript, SQL\nLanguages: English, Spanish' }).skills)
      .toBe('Development: TypeScript, SQL, PostgreSQL (via Supabase)\nLanguages: English, Spanish')
  })

  test("with no skills section and no bullet for the tool, the skill goes in the project's tech line", () => {
    const tech = { experience: [{ bullets: ['Ran the help desk'] }], projects: [{ name: 'OpenShelf', tech: 'React, Supabase', bullets: ['Built it'] }] }
    expect(sourceTies(tech, tech, [tie], RESUME, POSTING).projects[0].tech).toBe('React, Supabase (PostgreSQL)')
  })

  test('a posting that words the skill differently adds nothing, but a bare mention still gets its source', () => {
    const bare = { ...base, summary: 'Runs PostgreSQL in production.', skills: 'PostgreSQL, TypeScript', experience: [{ bullets: ['Built OpenShelf on PostgreSQL', 'Ran the help desk'] }] }
    const out = sourceTies(bare, base, [tie], RESUME, 'We use Postgres.')
    expect(out).toEqual({ ...base, skills: 'PostgreSQL (via Supabase), TypeScript' })
    expect(sourceTies(base, base, [tie], RESUME, 'We use Postgres.')).toEqual(base)
  })

  test('an everyday word is not taken for a skill spelled like it', () => {
    const go = { skill: 'Go', via: 'Gin' }
    const plain = { summary: 'Ready to go live.', experience: [{ bullets: ['Wrote the go-to-market plan'] }] }
    expect(sourceTies(plain, base, [go], 'Built APIs in Gin', POSTING)).toEqual(plain)
  })

  test('a tool that is only a group label still leaves room for the skill', () => {
    const grouped = { ...base, skills: 'Development: TypeScript\nSupabase: auth, storage' }
    expect(canPlace(grouped, tie)).toBe(true)
    expect(placeTie(grouped, tie).skills).toBe('Development: TypeScript, PostgreSQL (via Supabase)\nSupabase: auth, storage')
  })

  test("keeps the summary's line breaks", () => {
    expect(run({ summary: 'Builds apps.\n\nShips them.' }).summary).toBe('Builds apps.\n\nShips them.')
  })

  test("keeps words the user's own edited version already had", () => {
    const own = { ...base, summary: 'I tuned PostgreSQL indexes for two years.', skills: 'PostgreSQL, TypeScript', experience: [{ bullets: ['Ran PostgreSQL backups'] }] }
    expect(run(own, [tie], own)).toEqual(own)
  })

  test('takes back a bullet or summary sentence that names the skill without its tool', () => {
    const out = run({ summary: 'Full-stack developer. Runs PostgreSQL in production.', experience: [{ bullets: ['Built OpenShelf on PostgreSQL', 'Ran the help desk'] }] })
    expect(out.summary).toBe('Full-stack developer.')
    expect(out.experience[0].bullets).toEqual(['Built OpenShelf on Supabase', 'Ran the help desk'])
    expect(run({ experience: [{ bullets: ["Built OpenShelf on Supabase's PostgreSQL database", 'Ran the help desk'] }] }).experience[0].bullets[0]).toBe("Built OpenShelf on Supabase's PostgreSQL database")
  })

  test('removes a "(via X)" whose X is not on the resume', () => {
    const out = run({
      skills: 'TypeScript, Kafka (via Confluent), Vercel (via Netlify), React (via Next.js)',
      summary: 'Developer. Ran Kafka (via Confluent) daily.',
      experience: [{ bullets: ['Built OpenShelf with Kafka (via Confluent)', 'Ran the help desk'] }],
    }, [])
    expect(out.skills).toBe('TypeScript, Vercel, React (via Next.js)')
    expect(out.summary).toBe('Developer.')
    expect(out.experience[0].bullets[0]).toBe('Built OpenShelf on Supabase')
  })

  test('changes nothing without a tie or a "(via X)"', () => {
    const resume = { ...base, skills: 'PostgreSQL,TypeScript | Go\n\nJava' }
    expect(sourceTies(resume, base, [], RESUME, POSTING)).toEqual(resume)
  })
})
