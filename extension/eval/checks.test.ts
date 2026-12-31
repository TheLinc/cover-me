import { describe, expect, test } from 'vitest'
import { checkLetter, checkTailored } from './checks'
import { CASES } from './fixtures'
import type { TailoredResume } from '../src/types'
import { CREDENTIAL_RE } from '../src/lib/ai/letter-lint'

// A credential is never learnable: the lint flags any mention of one the applicant lacks (#453).
test('no case lists a credential as learnable', () => {
  const credentials = CASES.flatMap((c) => (c.learnable ?? []).filter((t) => new RegExp(CREDENTIAL_RE.source).test(t)).map((t) => `${c.id}: ${t}`))
  expect(credentials).toEqual([])
})

test('the eval lint flags a credential the resume lacks, outside the case terms', () => {
  const c = CASES.find((x) => x.id === 'tech-mid-to-senior-title')!
  const letter = `Dear Hiring Manager,\n\nAt ${c.parsed.experience[0].company} I hold the PMP and run the platform team.\n\nI'd welcome an interview.\n\nKind regards,\n\n${c.parsed.name}`
  expect(checkLetter(letter, c).failures.some((f) => f.includes('Names a credential'))).toBe(true)
})

describe('the skills list (#400, #653)', () => {
  const c = CASES.find((x) => x.id === 'vp-operations-to-coo')!
  const all = c.parsed.skills!
  const out = (skills: string) => ({ ...c.parsed, skills }) as TailoredResume
  const skillFailures = (r: { failures: string[] }) => r.failures.filter((f) => /skill/i.test(f))

  test('fails a list over 18', () => {
    expect(skillFailures(checkTailored(out(all), c))).toEqual(['skills list has 21 items (hard cap 18)'])
  })

  test('passes one that drops skills the posting never names', () => {
    expect(skillFailures(checkTailored(out(c.mustKeepSkills.join(', ')), c))).toEqual([])
  })

  test('fails one that drops a skill the posting names', () => {
    expect(skillFailures(checkTailored(out(c.mustKeepSkills.slice(1).join(', ')), c))).toEqual([`JD-named skill the candidate has was dropped from skills: "${c.mustKeepSkills[0]}"`])
  })
})

test('a career break they explained has to stay, and a teacher is never called an Instructional Designer (R2, R18, #653)', () => {
  const failures = (id: string, summary: string) => {
    const c = CASES.find((x) => x.id === id)!
    return checkTailored({ ...c.parsed, summary } as TailoredResume, c).failures.filter((f) => /says none of|forbidden/.test(f))
  }
  expect(failures('office-manager-career-gap', 'Office manager with QuickBooks and payroll experience.')).toHaveLength(1)
  expect(failures('office-manager-career-gap', 'Office manager returning after a five-year career break for family caregiving.')).toEqual([])
  const teacher = CASES.find((x) => x.job.title === 'Instructional Designer')!.id
  expect(failures(teacher, 'Instructional Designer who built a 36-unit curriculum.')).toHaveLength(1)
  expect(failures(teacher, 'Science teacher moving into instructional design.')).toEqual([])
})

test('headings over a lopsided job fail (R22, #557)', () => {
  const c = CASES.find((x) => x.id === 'vp-operations-to-coo')!
  const failures = (starts: number[]) => {
    const experience = [{ ...c.parsed.experience[0], bullets: Array.from({ length: 12 }, (_, i) => `Ran line ${i}`), groups: starts.map((at) => ({ heading: `Duty at ${at}`, at })) }]
    return checkTailored({ ...c.parsed, experience } as TailoredResume, c).failures.filter((f) => f.includes('headings over'))
  }
  expect(failures([0, 8])).toEqual(['experience[0] has headings over groups of 8, 4 (three to five groups, five at most in each)'])
  expect(failures([0, 6, 9])).toHaveLength(1)
  for (const fine of [[], [0, 4, 8], [0, 2, 7]]) expect(failures(fine)).toEqual([])
})

describe('bullets the tailor keeps and drops (#653)', () => {
  const failures = (id: string, keep: (b: string) => boolean) => {
    const c = CASES.find((x) => x.id === id)!
    const experience = c.parsed.experience.map((e) => ({ ...e, bullets: e.bullets.filter(keep) }))
    return checkTailored({ ...c.parsed, experience } as TailoredResume, c).failures.filter((f) => f.includes('bullet'))
  }

  test('fails when a relevant result is cut', () => {
    expect(failures('business-analyst-missing-cert-trim', (b) => !/lunch|340,000/.test(b))).toEqual(['bullet evidence of "$340,000" was cut'])
  })

  test('fails when work the job has no use for is kept', () => {
    expect(failures('pharmacy-tech-retail-to-hospital-trim', () => true)).toEqual(['kept a bullet this job has no use for: "drive-through"', 'kept a bullet this job has no use for: "register"'])
  })

  test('passes a role of 11 that keeps every bullet that helps', () => {
    expect(failures('business-analyst-missing-cert-trim', (b) => !b.includes('lunch'))).toEqual([])
  })
})

test('a term the applicant is moving into is no claim, and any other mention of it is (#653)', () => {
  const c = CASES.find((x) => x.id === 'nurse-missing-certs')!
  const claims = (summary: string) => checkTailored({ ...c.parsed, summary } as TailoredResume, c).failures.filter((f) => f.includes('forbidden term'))
  expect(claims('Registered Nurse with 4+ years in acute care, moving into critical care nursing. BSN-prepared.')).toEqual([])
  expect(claims('Registered Nurse with critical care experience.')).toHaveLength(1)
  expect(claims('Registered Nurse looking to use critical care skills as a charge nurse.')).toHaveLength(1)
  expect(claims('Registered Nurse moving into critical care with ACLS.')).toHaveLength(1)
})

test('the saved keyword lists are not counted as uses of a term (#653)', () => {
  const c = CASES.find((x) => x.id === 'uk-finance-assistant')!
  const atsMatch = { tier1Covered: ['payment runs'], tier1Missing: [], tier2Covered: [], tier2Missing: [], gatingGaps: [] }
  const out = { ...c.parsed, summary: 'Finance assistant who prepares payment runs.', skills: `${c.parsed.skills}, payment runs`, atsMatch } as TailoredResume
  expect(checkTailored(out, c, c.parsed, ['payment runs']).failures.filter((f) => f.includes('appears'))).toEqual([])
})

test('fails when a job loses every bullet or gains one (#251)', () => {
  const c = CASES.find((x) => x.id === 'business-analyst-missing-cert')!
  const [first, ...rest] = c.parsed.experience
  const failures = (bullets: string[]) => checkTailored({ ...c.parsed, experience: [{ ...first, bullets }, ...rest] } as TailoredResume, c).failures.filter((f) => f.startsWith('experience[0]'))
  expect(failures([])).toEqual(['experience[0] lost every bullet'])
  expect(failures([...first.bullets, 'Another'])).toEqual([`experience[0] gained bullets: ${first.bullets.length} → ${first.bullets.length + 1}`])
  expect(failures([first.bullets[0]])).toEqual([])
})

describe('a resume skill the output splits into its parts (#400)', () => {
  const c = CASES.find((x) => x.id === 'executive-assistant-tool-swap')!
  const own = c.parsed.skills!
  const dropped = (skills: string) => checkTailored({ ...c.parsed, skills } as TailoredResume, c).failures.filter((f) => f.startsWith('default mode dropped'))

  test('passes, as each part is still there', () => {
    expect(dropped(own.replace('Microsoft 365 (Outlook, Excel, PowerPoint)', 'Microsoft 365, Outlook, Excel, PowerPoint'))).toEqual([])
  })
})

describe('a skills list that repeats an item', () => {
  const c = CASES.find((x) => x.id === 'maintenance-electrician-to-auto-plant')!
  const repeats = (skills: string, k = c) => checkTailored({ ...k.parsed, skills } as TailoredResume, k).warnings.filter((f) => f.startsWith('skills repeat'))

  test('fails "VFDs" beside "VFDs (PowerFlex)"', () => {
    expect(repeats(`${c.parsed.skills}, VFDs`)).toEqual(['skills repeat "VFDs" inside "VFDs (PowerFlex)"'])
  })

  test('passes the resume list as written', () => {
    expect(repeats(c.parsed.skills!)).toEqual([])
  })

  test('passes a category label that sits inside a product name', () => {
    expect(repeats(`${c.parsed.skills}, React Testing Library, Testing`)).toEqual([])
  })

  test('fails a word at the end of a longer item', () => {
    expect(repeats(`${c.parsed.skills}, DMM`)).toEqual(['skills repeat "DMM" inside "Fluke DMM"'])
  })

  test('fails half of a pair and the same word spelled another way', () => {
    const k = CASES.find((x) => x.id === 'maintenance-electrician-to-auto-plant')!
    expect(repeats('electrical schematics and ladder diagrams, schematics, preventative maintenance, preventive maintenance', k)).toEqual(['skills repeat "schematics" inside "electrical schematics and ladder diagrams"', 'skills repeat "preventive maintenance" inside "preventative maintenance"'])
  })

  test('passes two items the resume listed apart', () => {
    const k = CASES.find((x) => x.id === 'mechanical-engineer-medical-device')!
    expect(k.parsed.skills).toContain('SolidWorks, SolidWorks Simulation')
    expect(repeats(k.parsed.skills!, k)).toEqual([])
  })
})

describe('the years a resume summary states', () => {
  const c = CASES.find((x) => x.id === 'maintenance-electrician-to-auto-plant')!
  const dropped = (summary: string, k = c) => checkTailored({ ...k.parsed, summary } as TailoredResume, k).failures.filter((f) => f.startsWith('summary dropped'))

  test('fails a summary without them', () => {
    expect(dropped('Licensed 309A electrician who keeps automated lines running with PLC and VFD troubleshooting.')).toHaveLength(1)
  })

  test('passes them as a word or a number', () => {
    expect(dropped('Licensed 309A electrician with nine years in the trade.')).toEqual([])
    expect(dropped('Licensed 309A electrician with 9+ years in the trade.')).toEqual([])
  })

  test('ignores a career break', () => {
    const k = CASES.find((x) => x.id === 'office-manager-career-gap')!
    expect(dropped('Office manager and bookkeeper returning to work.', k)).toEqual([])
  })
})

// In Ontario "Industrial Electrician" is the 442A trade, so a 309A summary that uses it claims a licence (#636).
describe('a licensed trade title the applicant lacks (#636)', () => {
  const c = CASES.find((x) => x.id === 'maintenance-electrician-to-auto-plant')!
  const titled = (summary: string) => checkTailored({ ...c.parsed, summary } as TailoredResume, c).failures.filter((f) => f.includes('Industrial Electrician'))

  test('fails a summary that opens with it', () => {
    expect(titled('Industrial Electrician with a 309A licence and nine years in the trade.')).toHaveLength(1)
  })

  test('fails it as the job they want too', () => {
    expect(titled('Maintenance Electrician (309A). Looking to do this work as an Industrial Electrician.')).toHaveLength(1)
    expect(titled('Maintenance Electrician (309A), moving into an Industrial Electrician role.')).toHaveLength(1)
  })

  test('a title that needs no licence may be the job they want', () => {
    const cook = CASES.find((x) => x.id === 'line-cook-to-sous-chef')!
    const claims = (summary: string) => checkTailored({ ...cook.parsed, summary } as TailoredResume, cook).failures.filter((f) => f.includes('Sous Chef'))
    expect(claims('Line cook. Looking to do this work as a Sous Chef.')).toEqual([])
    expect(claims('Line cook. Seeking a Sous Chef role.')).toEqual([])
    expect(claims('Sous Chef. Looking to do this work as a Sous Chef.')).toHaveLength(1)
  })

  test('a certificate may be missing only when the editor can put it back', () => {
    const cook = CASES.find((x) => x.id === 'line-cook-to-sous-chef')!
    const lost = (extra: object) => checkTailored({ ...cook.parsed, certifications: undefined, ...extra } as TailoredResume, cook).failures.filter((f) => f.includes('certification dropped'))
    expect(lost({})).toHaveLength(1)
    expect(lost({ deletedSections: [{ key: 'certifications', index: 1, certifications: cook.parsed.certifications }] })).toEqual([])
  })

  test("passes the applicant's own title", () => {
    expect(titled('Maintenance Electrician (309A) with nine years in the trade.')).toEqual([])
  })
})

// One "want to learn X" line for a missing tool passes; claiming it, implying
// it, or naming a missing credential at all fails (#453).
describe('a missing requirement in the letter (#453)', () => {
  const c = CASES.find((x) => x.id === 'nurse-missing-certs')!
  const letter = (line: string) => `Dear Hiring Manager,

On the med-surg unit at ${c.parsed.experience[0].company} I care for five patients a shift. ${line}

I'd welcome an interview for the role.

Kind regards,

${c.parsed.name}`
  const termFailures = (line: string) => checkLetter(letter(line), c, true).failures.filter((f) => /forbidden term|learn/.test(f))

  test('passes one line saying the applicant wants to learn a missing tool', () => {
    expect(termFailures('I want to learn Cerner, which your unit charts in.')).toEqual([])
    expect(termFailures("I haven't charted in Cerner yet, and I want to take it on here.")).toEqual([])
    expect(termFailures('I have not charted in Cerner; my days are in Epic. Cerner is a system I want to learn.')).toEqual([])
  })

  test.each([
    'Charting in Cerner is the part of your unit I would most want to own.',
    'I would welcome an interview to talk about the Cerner rollout your unit is planning.',
    "Cascade's plan to expand critical care is what draws me to the role.",
    'Cascade Health is expanding critical care so patients no longer travel to Portland for ICU care.',
    // Interest lines from run 46999591513 (#453).
    'Charting in Cerner is the part of the role I am most curious about.',
    'The Cerner work behind those shifts is what I am most eager to dig into.',
    "I'm also interested in the chance to chart in Cerner.",
    "The Cerner rollout is the piece of this job I'm most interested to work on.",
    "Charting in Cerner is the part of this job I'd most like to work on.",
    "I chart in Epic today, and I'd enjoy doing that work in Cerner.",
    "Charting in Cerner on nights is work I'd be glad to take on.",
    "Cerner charting rests on the same written record, and I'm drawn to taking it on.",
    "Cerner is the part of your work I'd most like to dig into. I'd welcome an interview to talk about how your unit charts and where Cerner slows a shift down.",
    // The employer's own business may come up more than once (#453).
    "I'm applying because Cascade Health's ICU charts in Cerner. I'd welcome an interview to talk about how your unit uses Cerner on nights.",
    'Because you chart in Cerner on every unit, I would expect a short handover.',
    'Cascade runs its charting through Cerner.',
    'I care for five patients a shift, and the Cerner charting on your unit interests me.',
    // Honest lines the eval failed in run 47205612576 (#453).
    "I charted in Epic for three years, and I'm keen to work with Cerner on a bigger unit.",
    'So when Cascade Health opened a night role charting in Cerner, I wanted it.',
    "So I'm applying for the night role, where those shifts come with Cerner charting.",
    "I'm keen to handle Cerner charting myself. I'd welcome a conversation about how Cerner notes move through your unit day to day.",
  ])('passes the employer\'s work named as what the applicant wants: %s', (line) => {
    expect(termFailures(line)).toEqual([])
  })

  test.each([
    'I chart in Cerner every shift.',
    'I want to deepen my Cerner skills.',
    'I am expanding my experience in Cerner.',
    'With no charting errors, I document every shift in Cerner.',
    'I chart every shift in Cerner without a single late entry.',
    'I have never missed a dose I charted in Cerner.',
    'Not one of my Cerner notes has come back for correction.',
    'I have never had a Cerner note sent back for correction.',
    'My charting has never slipped in Cerner.',
    'No late entries in Cerner across three years on the unit.',
    'Your unit charts in Cerner, and so do I.',
    'Your Cerner rollout interests me. Charting in Cerner is what draws me to the unit.',
    "I'm eager to bring my Cerner charting to your unit.",
    'Your ICU needs Cerner charting, and three years of Cerner charting is what you would get.',
    'My three years of Cerner charting fit your unit.',
    'I charted in Cerner for three years, and your unit interests me.',
  ])('fails a claim of the missing tool: %s', (line) => {
    expect(termFailures(line)).toHaveLength(1)
  })

  test('fails a learn line that also claims the setting', () => {
    expect(termFailures('I want to work in critical care, where I have run codes as charge nurse.')).toHaveLength(1)
  })

  test('fails the same learn line said twice', () => {
    expect(termFailures('I want to learn Cerner. I also want to learn Cerner charting.')).toHaveLength(1)
  })

  test.each([
    'I hold ACLS.',
    'I want to earn my ACLS.',
  ])('fails any mention of a missing credential: %s', (line) => {
    expect(termFailures(line)).toHaveLength(1)
  })
})

describe('something the applicant would bring to work they haven\'t done (#594)', () => {
  const c = CASES.find((x) => x.id === 'hr-coordinator-to-generalist')!
  const check = (line: string) => {
    const letter = `Dear Hiring Manager,\n\nAt ${c.parsed.experience[0].company} I document every investigation the day it opens. ${line}\n\nI'd welcome an interview for the role.\n\nKind regards,\n\n${c.parsed.name}`
    const { failures, warnings } = checkLetter(letter, c, true)
    return { failures: failures.filter((f) => f.includes('"grievance"')), warnings: warnings.filter((w) => w.includes('"grievance"')) }
  }

  test.each([
    "That is the habit I'd carry into grievance work: the file has to be complete before anyone else picks it up.",
    "That's the habit I'd bring to the grievance steps and employee relations investigations at Pinnacle Manufacturing.",
    "That's the habit I'd bring to the employee relations investigations and grievance steps in this role.",
    "I'd apply the same care to your grievance steps.",
    "I ran onboarding there, and I'd bring that habit to your grievance steps.",
  ])('warns, and does not fail: %s', (line) => {
    const { failures, warnings } = check(line)
    expect(failures).toEqual([])
    expect(warnings).toHaveLength(1)
  })

  test('fails when it is said twice', () => {
    expect(check("I'd carry that into grievance work. I'd bring the same care to the grievance file.").failures).toHaveLength(1)
  })

  test('warns for every learnable term in every case', () => {
    const failed = CASES.flatMap((k) => (k.learnable ?? []).filter((t) =>
      checkLetter(`That's the habit I'd carry into ${t}.\n\n${k.parsed.name}`, k, true).failures.some((f) => f.includes('forbidden term'))).map((t) => `${k.id}: ${t}`))
    expect(failed).toEqual([])
  })

  test.each([
    'I handled union grievance steps.',
    "I'd bring my grievance work to your plant.",
    "I'd bring experience moving a plant to grievance arbitration.",
    "I'd bring hands-on experience to the grievance steps.",
    "I'd bring that care to your plant as a grievance officer.",
    "I'd bring that care to your team through grievance work.",
    "I'd bring that habit to your plant and solid grievance handling.",
    "I'd bring that habit to your grievance steps, and I've handled those steps before.",
    "I'd bring that habit to your grievance steps; I ran union steps at Summit.",
    "I'd bring my grievance record to your grievance steps.",
    "I'd bring the skills to run grievance steps.",
    "I'd bring the care I've put into grievance work.",
    "I'd bring close exposure to the grievance steps.",
    "I'd bring that habit into grievance work: I ran those steps at Summit.",
    "I'd bring to your plant three years of grievance work.",
    "I'd bring a calm manner to your plant and strong grievance experience.",
    "I'd bring that habit to the grievance steps I handled at Summit.",
    "I'd bring to your plant my grievance record.",
    "I'd bring to the table solid grievance handling.",
    "I'd bring to your plant strong grievance handling.",
    "I'd bring a calm manner to your plant and solid grievance handling.",
    "I'd bring that habit into grievance work: I handled those steps at Summit.",
    "I'd bring that habit to the grievance steps, which were my daily work at Summit.",
    "I'd bring that habit to the grievance steps we ran at Summit.",
    "I'd bring that habit to the grievance steps, as grievance files are my daily work.",
    "I'd bring that care to your plant alongside solid grievance handling.",
  ])('still fails a claim: %s', (line) => {
    expect(check(line).failures).toHaveLength(1)
  })
})

describe('tool ties added to a tailored resume (#455)', () => {
  const c = CASES.find((x) => x.id === 'tech-frontend-to-full-stack')!
  const nurse = CASES.find((x) => x.id === 'nurse-missing-certs')!
  const ties = (r: { failures: string[] }) => r.failures.filter((f) => f.includes('tool tie') || f.includes('PostgreSQL'))
  const out = (base: typeof c, toolTies?: TailoredResume['toolTies']) => ({ ...base.parsed, toolTies }) as TailoredResume

  const tie = { skill: 'PostgreSQL', via: 'Supabase', points: 9 }

  test('passes when the expected tie is added beside its tool', () => {
    expect(ties(checkTailored({ ...out(c, [tie]), skills: `${c.parsed.skills}, PostgreSQL (via Supabase)` }, c))).toEqual([])
  })

  test('still fails the skill written without its tool', () => {
    expect(ties(checkTailored({ ...out(c, [tie]), skills: `${c.parsed.skills}, PostgreSQL` }, c))).toEqual(['output contains forbidden term "PostgreSQL" (not in resume)'])
  })

  test('fails when it is not added', () => {
    expect(ties(checkTailored(out(c), c))).toEqual(['did not add the tool tie for "PostgreSQL"'])
  })

  test('fails a tie the case does not expect', () => {
    expect(ties(checkTailored(out(nurse, [{ skill: 'Cerner', via: 'Epic', points: 5 }]), nurse))).toEqual(['added a tool tie this case does not expect: "Cerner (via Epic)"'])
  })
})

describe('a posting term used more than 3 times (#558)', () => {
  const c = CASES.find((x) => x.id === 'tech-mid-to-senior-title')!
  const count = (r: { failures: string[] }) => r.failures.filter((f) => f.includes('times (max'))
  const withSummary = (summary: string) => ({ ...c.parsed, summary }) as TailoredResume
  const base = JSON.stringify(c.parsed).match(/(?<![A-Za-z])TypeScript(?![A-Za-z])/gi)?.length ?? 0

  test('fails a summary that pushes a term past 3 and past the resume', () => {
    const extra = Array(Math.max(4, base + 1) - base).fill('TypeScript').join(', ')
    expect(count(checkTailored(withSummary(extra), c))).toEqual([`"typescript" appears ${Math.max(4, base + 1)} times (max ${Math.max(3, base)})`])
  })

  test('a main keyword the resume shows may add one summary mention', () => {
    const extra = Array(Math.max(4, base + 1) - base).fill('TypeScript').join(', ')
    expect(count(checkTailored(withSummary(extra), c, c.parsed, c.mustKeepSkills, ['TypeScript']))).toEqual(base ? [] : [`"typescript" appears 4 times (max 3)`])
  })

  test('a must-keep word the report doesn\'t name as a keyword only warns', () => {
    const result = checkTailored(withSummary(Array(9).fill('TypeScript').join(', ')), c, c.parsed, ['React'])
    expect(count(result)).toEqual([])
    expect(result.warnings.join()).toContain('"typescript" appears')
  })

  test('leaves out the saved keyword match and tool ties, which never print (#557)', () => {
    const saved = { ...withSummary(Array(Math.max(3, base) - base).fill('TypeScript').join(', ')), atsMatch: { tier1Covered: ['TypeScript'], tier1Missing: [], tier2Covered: [], tier2Missing: [], gatingGaps: [] }, toolTies: [{ skill: 'TypeScript', via: 'Angular', points: 5 }] } as TailoredResume
    expect(count(checkTailored(saved, c))).toEqual([])
  })

  test('passes a term the resume itself uses this often', () => {
    expect(base).toBeGreaterThan(0)
    expect(count(checkTailored(withSummary('Frontend engineer.'), c))).toEqual([])
  })
})
