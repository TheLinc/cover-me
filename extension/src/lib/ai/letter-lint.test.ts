import { describe, expect, test } from 'vitest'
import { extractNumbers, fullResume, lintLetter, unshownSentences } from './letter-lint'
describe('invented numbers', () => {
  const letter = (sentence: string) => `Dear Hiring Manager,\n\n${sentence}\n\nKind regards,\nAlex Doe`
  const invented = (sentence: string, ...numberSources: string[]) =>
    lintLetter(letter(sentence), { numberSources }).violations.filter((v) => v.startsWith('Uses the number'))

  const plates = 'The 240th plate has to look and taste like the 10th.'

  test('flags a hard number found in no source', () => {
    expect(invented(plates, 'Line cook, 6 years.', 'Sous chef wanted.', '')).toHaveLength(1)
  })

  test.each([
    ['the resume', 'Plated 240 covers a night.', '', ''],
    ['the posting', 'Line cook.', 'A 240-seat dining room.', ''],
    ['the supplemental text', 'Line cook.', '', 'I ran a 240-cover banquet.'],
  ])('accepts a hard number from %s', (_, resume, posting, supplemental) => {
    expect(invented(plates, resume, posting, supplemental)).toEqual([])
  })

  test('leaves small numbers alone', () => {
    expect(invented('I have 10 years on the line.', 'Line cook since the start.')).toEqual([])
  })

  test.each([
    ['$1.2 million', 'Cut food costs by $1.2M.'],
    ['40 percent', 'Cut waste 40%.'],
    ['$40K', 'Saved $40,000 a year.'],
    ['$2M-3M', 'Ran budgets from $2M to $3M.'],
  ])('matches %s across formats', (amount, resume) => {
    expect(invented(`I cut costs by ${amount}.`, resume)).toEqual([])
  })

  test('flags money and percentages missing from the sources', () => {
    expect(invented('I cut waste 40 percent and saved $5 million.', 'Line cook.')).toHaveLength(2)
  })

  test.each([
    'I supported 20 K-12 schools.',
    'I closed 15 B2B accounts.',
    'I ran 4 M&A deals.',
  ])('reads a letter after the number as a word, not a K/M/B suffix: %s', (s) => {
    expect(invented(s, 'Supported 20 schools, 15 accounts, 4 deals.')).toEqual([])
  })

  test('counts the company name as a source', () => {
    expect(lintLetter(letter('3M runs 3M plants.'), { companyName: '3M', numberSources: [''] })
      .violations.filter((v) => v.startsWith('Uses the number'))).toEqual([])
  })

  test('is off without numberSources', () => {
    expect(lintLetter(letter(plates)).violations.some((v) => v.startsWith('Uses the number'))).toBe(false)
  })
})

test('extractNumbers leaves a trailing comma out of the number', () => {
  expect(extractNumbers('a staff of 400, all hourly')).toEqual([{ raw: '400', norm: '400', hard: true }])
})

// Sentence shapes the judge flagged in every letter of the 2026-11-11 eval
// run (#198). Each rule has one realistic sentence that must still pass.
describe('templated sentence shapes', () => {
  const letter = (...paragraphs: string[]) => `Dear Hiring Manager,\n\n${paragraphs.join('\n\n')}\n\nKind regards,\nAlex Doe`
  const flagged = (prefix: string, ...paragraphs: string[]) =>
    lintLetter(letter(...paragraphs), { companyName: 'Acme' }).violations.some((v) => v.startsWith(prefix))
  const opener = 'At Halcyon I cut page load from 1.2s to 400ms.'
  const close = 'Could we talk next week?'

  test.each([
    'My strongest qualification is simple: I find data problems early.',
    'My strongest qualification for Acme is the onboarding work.',
  ])('announced point: %s', (s) => expect(flagged('Announces', opener, s)).toBe(true))
  test('announced point leaves a plain claim alone', () => {
    expect(flagged('Announces', opener, 'The fix was simple, and it held for two years.')).toBe(false)
  })

  test.each([
    'That is data onboarding in practice.',
    'This is what worker activation looks like in practice.',
    // #206: the tidy line after an example
    'I closed the books in four days. That is the work I do every month.',
    "I closed the books in four days. That's how I already work at Fernwood, where the counts close by noon.",
    "I closed the books in four days. That's exactly what I've been doing.",
    "I trained four new hires on the close. That's the habit I'd bring to Pinnacle.",
    "I closed the books in four days. That's the standard I already hold myself to.",
    "I closed the books in four days. That's the standard I want to work to.",
  ])('label: %s', (s) => expect(flagged('Labels', opener, s, close)).toBe(true))
  test.each([
    'I put that plan into practice across three warehouses.',
    'This is my eighth year in practice as a family physician.',
    // A past-tense line says something the example didn't, so it isn't a label (#206).
    "I ran the vendor bid in 2022. That's how I met the plant manager who later hired me.",
    'I audited the stockroom. That is what I learned there: the counts were off by a shelf.',
    "I spent two years on structural steel. That's where I learned that most bad welds are decided before the arc starts.",
    // Mid-paragraph the line leads into what follows, here a question in the close (#206).
    'I can bring the cutover plan. That is the part I would want to hear about first. Could we talk next week?',
  ])('label leaves alone: %s', (s) => expect(flagged('Labels', opener, s, close)).toBe(false))
  // Naming what to talk about is the close's job (https://github.com/TheLinc/cover-me/commit/9dbe964).
  test.each([
    'Could we talk next week about the Halcyon cutover? That is exactly the conversation I want to have.',
    'Could we set up a short call? The Halcyon cutover is the first thing I would raise. That is the project I would bring to a first conversation.',
  ])('label leaves the close alone: %s', (s) => expect(flagged('Labels', opener, s)).toBe(false))
  test('label message quotes the line, so the retry can find it', () => {
    // Quoting matters: given only stock examples, the full eval's welder retry kept the line (#206).
    const v = lintLetter(letter(opener, "I kept zero rework on both jobs. That's the standard I'd bring to Gulf Coast Energy Services.", close)).violations
    expect(v.find((x) => x.startsWith('Labels'))).toContain("That's the standard I'd bring to Gulf Coast Energy Services.")
  })

  // A short reaction to an employer detail: the judge called these "punchy
  // lines placed for rhythm" in the #206 full eval (12 of 72 letters).
  test.each([
    'Your analysts sit with the merchandising team. I like that setup.',
    'The role reports to the plant manager. I know that view.',
    'Each analyst owns one category. I like that kind of seat.',
  ])('reaction line: %s', (s) => expect(flagged('Reacts', opener, s, close)).toBe(true))
  test.each([
    'I know that warehouse well, because I ran its night shift for two years.',
    'I like that the team reviews every query before it ships, since my first manager did the same.',
  ])('reaction line leaves a sentence with a fact alone: %s', (s) => expect(flagged('Reacts', opener, s, close)).toBe(false))
  test('reaction line leaves the close alone', () => {
    expect(flagged('Reacts', opener, 'Could we talk next week? I like that idea.')).toBe(false)
  })

  test.each([
    'Documentation is a habit for me, not an afterthought.',
    'I treat testing as a craft, not a chore!',
    'It was not just a migration but a rebuild of how we shipped.',
  ])('contrast: %s', (s) => expect(flagged('Uses an "X, not Y"', opener, s)).toBe(true))
  test('contrast leaves a mid-sentence factual contrast alone', () => {
    expect(flagged('Uses an "X, not Y"', opener, 'We kept the ledger in Postgres, not a spreadsheet, so the audit took a day.')).toBe(false)
  })

  test.each([
    'Documentation is a habit for me.',
    'Checking the data first is second nature for me.',
  ])('trait claim: %s', (s) => expect(flagged('Tells', opener, s)).toBe(true))
  test('trait claim leaves a habit the team kept alone', () => {
    expect(flagged('Tells', opener, 'Weekly data reviews became a habit the whole team kept.')).toBe(false)
  })

  test.each([
    'Bad data is cheapest to fix before anyone builds a report on it.',
    'Good onboarding is mostly about removing steps.',
  ])('maxim opener: %s', (s) => expect(flagged('Opens with a general maxim', s)).toBe(true))
  test.each([
    'Acme is rebuilding its data pipeline, and that is work I have done twice.',
    'Six years on a med-surg unit taught me to spot a patient sliding before the monitor does.',
    'Your onboarding funnel loses most riders in week one.',
    'The team is hiring one engineer to build its web app from scratch.',
    'At U.S. Bank I rebuilt the reconciliation ledger.',
    'Last year Ferris cut checkout latency by half after the rebuild.',
  ])('maxim opener leaves alone: %s', (s) => expect(flagged('Opens with a general maxim', s)).toBe(false))
  test('maxim opener accepts the employer by its short name', () => {
    const opens = (companyName: string, s: string) =>
      lintLetter(letter(s, opener), { companyName }).violations.some((v) => v.startsWith('Opens with a general maxim'))
    expect(opens('Stackhouse Ventures', 'Stackhouse needs someone who can take a venture from idea to first revenue.')).toBe(false)
    expect(opens('The Acme Corp', 'Acme is hiring a data engineer.')).toBe(false)
    expect(opens('Acme, Inc.', "Acme's warehouse network is growing faster than its hiring.")).toBe(false)
    expect(opens('Stackhouse Ventures', 'Good onboarding is mostly about removing steps.')).toBe(true)
  })

  // The three recaps in the 2026-11-11 run opened with "I bring" (#198).
  test.each([
    'I bring data profiling, SQL and data modeling, plus a habit of writing down what I find. Could we talk this month?',
    'My mix of onboarding work and unit economics fits Acme well. Can we set up a call?',
  ])('closing recap: %s', (close) => expect(flagged('The closing', opener, close)).toBe(true))
  test.each([
    'If it helps, I can walk you through the Halcyon migration, what worked and what I would change. Could we talk next week?',
    'Next week, my manager and I start a pilot. Could we talk before then?',
    'I am free Monday, Tuesday or Thursday, and I can bring the migration plan to a first call.',
    'I would welcome the chance to walk you through my experience with the Ferris migration.',
    'If useful, I can share my background in clinical audits. Could we talk next week?',
  ])('closing recap leaves alone: %s', (close) => expect(flagged('The closing', opener, close)).toBe(false))
})

// The judge flagged the full name repeated in 22 of 72 letters (#206), so the
// full name is capped and a short name counts as a mention.
describe('company name', () => {
  const letter = (...paragraphs: string[]) => `Dear Hiring Manager,\n\n${paragraphs.join('\n\n')}\n\nKind regards,\nAlex Doe`
  const nameViolations = (companyName: string, ...paragraphs: string[]) =>
    lintLetter(letter(...paragraphs), { companyName }).violations.filter((v) => /company|full name/i.test(v))

  // In the full eval "Beacon" for Beacon Retail Group tripped the "beacon" rule, and the
  // retry dropped the name to one mention (#206).
  test('the short name is the employer, not an AI-flagged word', () => {
    const v = lintLetter(letter('I want to join Beacon Retail Group.', 'Beacon ships weekly, and so did I.'), { companyName: 'Beacon Retail Group' }).violations
    expect(v.filter((x) => x.includes('"beacon"'))).toEqual([])
  })
  test('the word itself is still flagged', () => {
    const v = lintLetter(letter('I want to join Beacon Retail Group.', 'Beacon ships weekly. My work was a beacon for the team.'), { companyName: 'Beacon Retail Group' }).violations
    expect(v.filter((x) => x.includes('"beacon"'))).toHaveLength(1)
  })

  test('a short name after the full one is fine', () => {
    expect(nameViolations('Acme Software', 'I want to join Acme Software.', 'Acme ships weekly, and so did I.')).toEqual([])
  })
  // One mention, or none, is fine: the floor of two made letters name the employer for its own sake (#453).
  test('allows a single mention, or none', () => {
    expect(nameViolations('Acme Software', 'I want to join Acme Software.')).toEqual([])
    expect(nameViolations('Acme Software', 'I want to join the team.')).toEqual([])
  })
  test('flags a letter that never uses the full name', () => {
    expect(nameViolations('Acme Software', 'I want to join Acme.', 'Acme ships weekly.')).toHaveLength(1)
  })
  test('flags the full name three times', () => {
    expect(nameViolations('Meridian Logistics UK',
      'Meridian Logistics UK runs 40 depots.', 'At Meridian Logistics UK I would own routing.', 'Could Meridian Logistics UK talk next week?')).toHaveLength(1)
  })
  // "the Department" didn't count when the short name came out as "U.S"
  // (https://github.com/TheLinc/cover-me/commit/8d9b7df).
  test('skips an abbreviation when picking the short name', () => {
    expect(nameViolations('U.S. Department of Labor', 'I want to join the U.S. Department of Labor.', 'The Department enforces wage rules.')).toEqual([])
  })
  test('does not tell the retry which short form to use', () => {
    // A suggested short form would often be wrong: "Valley" for Valley Medical Center (#206).
    const v = nameViolations('Valley Medical Center',
      'Valley Medical Center runs 40 beds.', 'At Valley Medical Center I would own intake.', 'Could Valley Medical Center talk next week?')
    expect(v).toHaveLength(1)
    expect(v[0]).not.toContain('"Valley"')
  })
  test('leaves the salutation out of the full-name cap', () => {
    const v = lintLetter(`Dear Meridian Logistics UK Team,\n\n${['Meridian Logistics UK runs 40 depots.', 'At Meridian Logistics UK I would own routing.'].join('\n\n')}\n\nKind regards,\nAlex Doe`,
      { companyName: 'Meridian Logistics UK' }).violations
    expect(v.filter((x) => x.startsWith('Repeats the company'))).toEqual([])
  })
  test('leaves a one-word name used three times alone', () => {
    expect(nameViolations('Northlight', 'Northlight runs 40 depots.', 'At Northlight I would own routing.', 'Could Northlight talk next week?')).toEqual([])
  })
  test('does not count a common word that only matches in lower case', () => {
    expect(nameViolations('General Mills', 'In general, I ship weekly.')).toEqual([])
  })
})

// "[Company] needs X, and that is the work I do": the judge flagged a posting
// restatement in 27 of 72 letters (#206).
describe('posting restatement pivot', () => {
  const lintPivot = (companyName: string, ...paragraphs: string[]) =>
    lintLetter(`Dear Hiring Manager,\n\n${paragraphs.join('\n\n')}\n\nKind regards,\nAlex Doe`, { companyName })
      .violations.some((v) => v.startsWith('Turns the posting'))
  const pivots = (companyName: string, sentence: string) =>
    lintPivot(companyName, `At Halcyon I cut page load from 1.2s to 400ms. ${sentence}`, 'Could we talk next week?')

  // The Question and Next step closes are meant to name an employer detail and what to raise
  // first, so the pivot rule must not fire there (https://github.com/TheLinc/cover-me/commit/d87c586).
  test.each([
    'Acme wants the close cut to five days by spring, and that is the first thing I would ask about. Could we talk next week?',
    "Your team needs the migration done by June; that's the part I would want to hear about first.",
  ])('leaves the close alone: %s', (close) => expect(lintPivot('Acme', 'At Halcyon I cut page load from 1.2s to 400ms.', close)).toBe(false))

  test.each([
    ['Acme Software', "Acme Software needs a Frontend Developer to build internal tools in React and TypeScript, and that is the work I've been doing."],
    ['Harbor & Vine', "Harbor & Vine needs inventory ordering and receiving done right every day, and I've done that work for four years."],
    ['Valley Medical Center', 'Valley Medical Center needs a technician who keeps that accuracy on every order, and that is how I already work.'],
    ['Riverbend Medical', "Riverbend needs a nurse who can carry a full caseload on nights; that is exactly what I did for two years at St. Anne's."],
    ['Acme', "You're looking for someone to own the close, and that's the job I have now."],
    ['Acme Software', "Acme's hiring a developer for internal tools, which is what I've built since 2021."],
    ['Acme', 'You need someone who can own the month-end close, and that is exactly what I do.'],
    ['Acme', "Acme is looking for an analyst who can clean messy data, which is what I've done since 2021."],
  ])('flags (%s): %s', (company, s) => expect(pivots(company, s)).toBe(true))
  test('pivot message quotes the sentence', () => {
    const s = 'Acme Software needs a developer for internal tools, and that is the work I do.'
    const v = lintLetter(`Dear Hiring Manager,\n\n${s}\n\nCould we talk next week?\n\nKind regards,\nAlex Doe`, { companyName: 'Acme Software' }).violations
    expect(v.find((x) => x.startsWith('Turns the posting'))).toContain(s)
  })

  test.each([
    ['Riverbend Medical', 'Riverbend needs a nurse who can carry a full caseload on nights without dropping details.'],
    ['Acme', 'Acme is hiring a second analyst because the first one moved to finance, and that team is still four people.'],
    ['Acme', 'When Acme needed a new vendor in 2022, I ran the bid, and that is how I met the team.'],
    ['Acme', 'If you need weekend cover, I can start on Saturdays.'],
    ['Acme Software', "You need someone on nights at Acme Software, and that's a shift my family can support."],
    // The need isn't the subject, or the turn is a reason or a time (https://github.com/TheLinc/cover-me/commit/9dbe964).
    ['Acme', 'I would like to hear what your team needs most in the first quarter, and that is where I would start our conversation.'],
    ['Acme', 'You want the close in five days, which is why I would start with the reconciliations.'],
    ['Acme', "Acme's needs shifted in 2023, and that is when I joined the vendor team."],
    ['Acme', 'Acme wants faster month-end reporting, and this year I cut ours from ten days to four.'],
    // The shape the write prompt's values paragraph asks for (#453).
    ['Acme', 'You want engineers who own a release end to end. At Halcyon I ran the cutover myself.'],
  ])('leaves alone (%s): %s', (company, s) => expect(pivots(company, s)).toBe(false))
})

// What the judge still flagged on the #206 full eval (run 43274484966):
// commentary on the facts, questions in the close, openers about the employer.
describe('commentary and framing', () => {
  const letter = (...paragraphs: string[]) => `Dear Hiring Manager,\n\n${paragraphs.join('\n\n')}\n\nKind regards,\nAlex Doe`
  const flagged = (prefix: string, ...paragraphs: string[]) =>
    lintLetter(letter(...paragraphs), { companyName: 'Acme' }).violations.some((v) => v.startsWith(prefix))
  const opener = 'At Halcyon I cut page load from 1.2s to 400ms.'
  const close = 'Could we talk next week?'

  test.each([
    'Acme builds internal tools in React and TypeScript for its own staff.',
    "Your Tier 2 queue gets whatever Tier 1 couldn't close, so the handoff decides how fast a case moves.",
  ])('opener about the employer: %s', (s) => expect(flagged('Opens by describing the employer', s, close)).toBe(true))
  test.each([
    opener,
    "Jordan Lee, who leads Acme's data team, suggested I apply.",
    "Acme's Jordan Lee suggested I apply for the analyst role.",
  ])('opener leaves alone: %s', (s) => expect(flagged('Opens by describing the employer', s, close)).toBe(false))

  test('flags a question about the employer in the close', () => {
    expect(flagged('Asks the employer a question', opener, 'Which parts of the old system still have no owner? Could we talk next week?')).toBe(true)
  })
  test.each([
    'Could we talk next week?',
    'When would suit you for a short call?',
  ])('close question leaves the request alone: %s', (c) => expect(flagged('Asks the employer a question', opener, c)).toBe(false))

  test.each([
    'I checked every feed by hand. That taught me to check the data before trusting any report.',
  ])('commentary: %s', (s) => expect(flagged('Explains what a fact means', opener, s, close)).toBe(true))
  // Saying why a result matters to this employer is part of the write prompt's point 2 (#453).
  test.each([
    'My first manager taught me SQL in my first month.',
    'I tracked which matters were billable for each client.',
    'It gave us a safer way to change shared components, which matters on a team that edits the same files.',
    'A slow first paint gets noticed at that volume, so the fix mattered.',
  ])('commentary leaves a fact alone: %s', (s) => expect(flagged('Explains what a fact means', opener, s, close)).toBe(false))

  // The pivot split in two, from a real letter after the #206 changes.
  test('flags the pivot split across two sentences', () => {
    const v = lintLetter(letter(opener, 'RandomTrees has an immediate opening for someone who can move between web, mobile, and cloud work. That\'s how my current job runs.', close), { companyName: 'RandomTrees' }).violations
    expect(v.some((x) => x.startsWith('Turns the posting'))).toBe(true)
  })
  test('leaves a follow-on fact alone', () => {
    const v = lintLetter(letter(opener, 'Acme is hiring for its Leeds depot. That is a 20-minute drive from my home.', close), { companyName: 'Acme' }).violations
    expect(v.some((x) => x.startsWith('Turns the posting'))).toBe(false)
  })
})

// A proof paragraph that lists the whole resume: 8 sentences in a letter
// generated after the #206 changes. The prompt asks for 4–6 and two accomplishments.
describe('long proof paragraph', () => {
  const letter = (...paragraphs: string[]) => `Dear Hiring Manager,\n\n${paragraphs.join('\n\n')}\n\nKind regards,\nAlex Doe`
  const flagged = (middle: string) =>
    lintLetter(letter('At Halcyon I cut page load from 1.2s to 400ms.', middle, 'Could we talk next week?')).violations.some((v) => v.startsWith('Paragraph 2 lists'))
  const s = (n: number) => Array.from({ length: n }, (_, i) => `I shipped release ${i + 1} on time.`).join(' ')
  test('flags eight sentences', () => expect(flagged(s(8))).toBe(true))
  test('leaves six alone', () => expect(flagged(s(6))).toBe(false))
})

// A test letter's close introduced a side project with "more than 400 GitHub stars"
// (https://github.com/TheLinc/cover-me/commit/6f99413).
describe('new figure in the close', () => {
  const letter = (...paragraphs: string[]) => `Dear Hiring Manager,\n\n${paragraphs.join('\n\n')}\n\nKind regards,\nAlex Doe`
  const flagged = (close: string) =>
    lintLetter(letter('At Halcyon I cut page load from 1.2s to 400ms for 60,000 users.', close)).violations.some((v) => v.startsWith('Adds a new figure'))
  test('flags a figure the letter has not given', () => {
    expect(flagged('OpenShelf has more than 900 GitHub stars. I\'d welcome an interview.')).toBe(true)
  })
  test('leaves a figure from earlier in the letter alone', () => {
    expect(flagged('I\'d welcome an interview to discuss the 60,000-user dashboards.')).toBe(false)
  })
  test.each([
    'Could we set up a 20-minute call next week?',
    'Could we find 30 minutes in the next two weeks?',
  ])('leaves a meeting length alone: %s', (c) => expect(flagged(c)).toBe(false))
})

// Council round 2 (#206): stock lines and a filler transition in all three letters.
describe('stock lines', () => {
  const letter = (...paragraphs: string[]) => `Dear Hiring Manager,\n\n${paragraphs.join('\n\n')}\n\nKind regards,\nAlex Doe`
  const flagged = (prefix: string, s: string) =>
    lintLetter(letter('At Halcyon I cut page load from 1.2s to 400ms.', s, 'Could we talk next week?'), { companyName: 'Arcadia' }).violations.some((v) => v.startsWith(prefix))
  test.each([
    'After five years on the staff side, I want a senior role. Arcadia is where I\'d like to take that step.',
    'I\'d bring the same attention to medication safety that has kept my record clean.',
    'I want a wider scope and colleagues to learn from. I\'d like to find both at Arcadia.',
    'I want mentoring to be a bigger part of my week. Your role has that in it, and it\'s the main reason I\'m applying.',
    'I want high-acuity patients. Teaching newer nurses is work I want to keep doing.',
  ])('flags: %s', (s) => expect(flagged('Ends on a stock line', s)).toBe(true))
  test.each([
    'The night shift is where I learned to triage fast.',
    // Wanting a field is the applicant's own reason, so it isn't a stock line (#206).
    'Fundraising is where I want to spend my working days.',
    'I\'d bring my own laptop.',
    // The shape the write step asks for after the story, so it must pass (#453).
    'For Arcadia\'s internal tools, that means screens that open before the user reaches for the mouse.',
  ])('leaves alone: %s', (s) => expect(flagged('Ends on a stock line', s)).toBe(false))
  test('flags "Separately," as a filler transition', () => {
    expect(flagged('Contains templated connective', 'Separately, I standardized vendor coding.')).toBe(true)
  })
})

// Council round 4 (#206): invented process told as a heroic contrast and a three-step list.
describe('story devices', () => {
  const letter = (...paragraphs: string[]) => `Dear Hiring Manager,\n\n${paragraphs.join('\n\n')}\n\nKind regards,\nAlex Doe`
  const flagged = (prefix: string, s: string) =>
    lintLetter(letter('At Halcyon I cut page load from 1.2s to 400ms.', s, 'Could we talk next week?')).violations.some((v) => v.startsWith(prefix))
  test('flags a "Rather than" contrast', () => {
    expect(flagged('Frames an action', 'Rather than keep clearing the exceptions one at a time, I went after the cause.')).toBe(true)
  })
  test('leaves "I would rather" alone', () => {
    expect(flagged('Frames an action', 'I would rather work nights than weekends.')).toBe(false)
  })
  test('flags three actions in a row', () => {
    expect(flagged('Lists three actions', 'I worked through how vendors were coded, settled on a single standard, and applied it across the records.')).toBe(true)
  })
  test('leaves two actions alone', () => {
    expect(flagged('Lists three actions', 'I reconciled the accounts and closed the books in five days.')).toBe(false)
  })
})

// A relevant duty told with "I also" is evidence, not padding: a blind
// council marked ~100-word letters thin when the old "I also" ban cut them (#206).
test('allows "I also" for a duty the letter tells', () => {
  const letter = 'Dear Hiring Manager,\n\nAt Halcyon I cut page load from 1.2s to 400ms.\n\nI precepted three new nurses. I also lead patient and family education.\n\nCould we talk next week?\n\nKind regards,\nAlex Doe'
  expect(lintLetter(letter).violations.some((v) => v.includes('I also'))).toBe(false)
})

// A retry in council round 11 (#206) dropped the "Dear …" line.
test('flags a letter with no salutation', () => {
  const body = 'At Halcyon I cut page load from 1.2s to 400ms.\n\nCould we talk next week?\n\nKind regards,\nAlex Doe'
  expect(lintLetter(body).violations.some((v) => v.startsWith('Missing the salutation'))).toBe(true)
  expect(lintLetter(`Dear Hiring Manager,\n\n${body}`).violations.some((v) => v.startsWith('Missing the salutation'))).toBe(false)
})

// Council round 13 (#206): the reason paragraph ended on a tidy restatement.
test('flags "the work I want to do next" as a stock line', () => {
  const letter = 'Dear Hiring Manager,\n\nAt Meadowbrook I close the books in five days.\n\nI want to account for a software business. It is a kind of work I have not done yet, and it\'s the work I want to do next.\n\nI\'d welcome an interview.\n\nKind regards,\nDaniel Okoro'
  expect(lintLetter(letter).violations.some((v) => v.startsWith('Ends on a stock line'))).toBe(true)
})

// L7 sets no word count, so the length floor is three paragraphs (#558).
describe('length', () => {
  const thin = Array.from({ length: 120 }, () => 'word').join(' ')
  const full = Array.from({ length: 300 }, () => 'word').join(' ')
  const body = (n: number) => `Dear Hiring Manager,\n\n${Array.from({ length: n }, () => 'word').join(' ')}.\n\nKind regards,\nAlex Doe`
  const short = (letter: string, resumeText?: string) =>
    lintLetter(letter, { resumeText }).violations.some((v) => v.includes('too short'))

  test('a resume of 250 words or more counts as full (#453)', () => {
    expect(fullResume(thin)).toBe(false)
    expect(fullResume(undefined)).toBe(false)
    expect(fullResume(full)).toBe(true)
  })

  test('flags a body under three paragraphs, whatever its word count (L7)', () => {
    expect(short(body(300), full)).toBe(true)
    expect(short(`Dear Hiring Manager,\n\n${'word '.repeat(50)}.\n\n${'word '.repeat(50)}.\n\nThank you.\n\nKind regards,\nAlex Doe`, full)).toBe(false)
  })
})

describe('lean-prompt style checks (docs/quality/log.md, 2026-12-14)', () => {
  const letter = (middle: string) => `Dear Hiring Manager,\n\nAt Hartley I process 600 invoices a month.\n\n${middle}\n\nThank you for your time. I'd welcome an interview.\n\nKind regards,\nAlex Doe`
  const flags = (middle: string, start: string) => lintLetter(letter(middle)).violations.some((v) => v.startsWith(start))

  test.each([
    ['I kept 100% accountability across 3 inspections.', true],
    ['I supervised 6 soldiers.', true],
    ['I review 8-10 pull requests a week.', false],
    ['The script saved the team 4 hours a week.', false],
    ['I finished my AAT Level 2 Certificate.', false],
    ['Pressure injuries fell from 9 to 3 a quarter.', false],
    ['I hold 3G and 4G certifications.', false],
    ['Readmissions fell 6% in a year.', false],
  ])('digit count: %s', (middle, flagged) => {
    expect(flags(middle, 'Writes a count under ten')).toBe(flagged)
  })

  test('flags talk about the posting and a stock reason frame', () => {
    expect(flags('Your posting lists SQL first.', 'Talks about the posting')).toBe(true)
    expect(flags('Your team ships every week.', 'Talks about the posting')).toBe(false)
    expect(flags('Your turnaround work is what draws me.', 'Gives the reason in a stock frame')).toBe(true)
    expect(flags('That is why the role caught my eye.', 'Gives the reason in a stock frame')).toBe(true)
    expect(flags('The Bradford role stood out to me.', 'Gives the reason in a stock frame')).toBe(true)
  })

  test('flags a bare wish standing in for the reason (L2)', () => {
    expect(flags("I'd like to do that kind of work as your Operations Supervisor.", 'Names the role with a bare wish')).toBe(true)
    expect(flags('I want to take that into the Sous Chef role.', 'Names the role with a bare wish')).toBe(true)
    expect(flags('Your DC runs 40 associates a shift, which is the size of team I ran.', 'Names the role with a bare wish')).toBe(false)
  })

  test('flags a walk back to an earlier job and education with dates (#584)', () => {
    expect(flags('Before that, I spent four years as a Unit Supply Specialist.', 'Walks back to an earlier job')).toBe(true)
    expect(flags('Before launch, every course is tested with students.', 'Walks back to an earlier job')).toBe(false)
    expect(flags('Before that, the export held up the reports every morning.', 'Walks back to an earlier job')).toBe(false)
    expect(flags('Before that, as a Unit Supply Specialist, I issued equipment for a company.', 'Walks back to an earlier job')).toBe(true)
    expect(flags('I studied for my A.A.S. in Logistics Management from 2019 to 2022.', 'Gives education with its dates')).toBe(true)
    expect(flags('I hold a BSN from Regis University.', 'Gives education with its dates')).toBe(false)
  })

  test('flags three sentences in a row that start with "I"', () => {
    expect(flags('I run the payments. I reconcile statements. I chase debtors.', 'Starts three sentences')).toBe(true)
    expect(flags('I run the payments. Each week I reconcile statements. I chase debtors.', 'Starts three sentences')).toBe(false)
  })
})

// Invented lessons that slipped past the lint in council round 4 (#206).
test.each([
  'At Brookfield I reconciled four bank accounts, which is where I learned to keep a ledger tied to the bank.',
  'I prepare the VAT workpapers for the finance manager, so I am used to figures being checked.',
  'I posted journals and reconciled four bank accounts, which gave me a grounding in keeping a ledger clean.',
])('flags an invented lesson: %s', (line) => {
  const letter = `Dear Hiring Manager,\n\nAt Hartley I process 600 invoices a month.\n\n${line}\n\nCould we talk next week?\n\nKind regards,\nAlex Doe`
  expect(lintLetter(letter).violations.some((v) => v.startsWith('Explains what a fact means'))).toBe(true)
})

// Set bridges onto the ad read as mechanical mapping (#206 letters-only run).
test.each([
  "I lead family education at St. Anne's, close to the family education this role includes.",
  'I have trained six apprentices, much like the training the job involves.',
])('flags a set bridge: %s', (line) => {
  const letter = `Dear Hiring Manager,

At St. Anne's I had zero medication errors.

${line}

I'd welcome an interview for the RN role.

Kind regards,
Alex Doe`
  expect(lintLetter(letter).violations.some((v) => v.startsWith('Maps the letter onto the ad'))).toBe(true)
})

// Words that imply experience the resume doesn't show (#453).
describe('implied experience', () => {
  const flagged = (line: string) =>
    lintLetter(`Dear Hiring Manager,

At Hartley I process 600 invoices a month.

${line}

I'd welcome an interview for the clerk role.

Kind regards,
Alex Doe`)
      .violations.some((v) => v.startsWith('Implies experience'))
  test.each([
    'I want to deepen my work in NetSuite.',
    'I am expanding my experience in month-end close.',
    "I'm familiar with Express.",
    'I am CPA-eligible.',
    'I have had exposure to SOX testing.',
    'I want to expand my experience in Kubernetes.',
    'I am eager to deepen expertise in Kubernetes.',
  ])('flags: %s', (line) => expect(flagged(line)).toBe(true))
  test.each([
    'I want to take on the API side in Express.',
    'I want to learn NetSuite.',
    'I deepened donor retention by 20% at Hartley.',
    'I enrolled 300 benefits-eligible employees each spring.',
    "I cut the bank's exposure to bad debt by 12%.",
  ])('allows: %s', (line) => expect(flagged(line)).toBe(false))
})

describe('a credential the applicant lacks (#453)', () => {
  const names = (line: string, heldText = 'Welder, Tulsa Steel Works. AWS D1.1 structural certification.') =>
    lintLetter(`Dear Hiring Manager,\n\nAt Tulsa Steel Works I weld bridge girders.\n\n${line}\n\nI'd welcome an interview.\n\nKind regards,\nSam Doe`, { heldText })
      .violations.find((v) => v.startsWith('Names a credential'))
  test.each([
    'Gulf Coast holds its pipe work to ASME Section IX procedures.',
    'Your sterile compounding under USP 797 interests me.',
    'I would like to talk about the Hazmat endorsement your routes need.',
  ])('flags: %s', (line) => expect(names(line)).toBeTruthy())
  test.each([
    'My AWS D1.1 certification covers the structural work.',
    'I care about the welds my friends and pals will drive over.',
  ])('allows: %s', (line) => expect(names(line)).toBeUndefined())
  test('a credential the candidate context says they are getting is allowed', () => {
    expect(names('I will hold ACLS before my start date.', 'RN resume\nGetting ACLS, March 2027')).toBeUndefined()
  })
  test('a credential the resume spells out is held', () => {
    expect(names('I hold BLS and PALS.', 'Certifications: Basic Life Support, Pediatric Advanced Life Support')).toBeUndefined()
    expect(names('I passed the CPA exam.', 'Certified Public Accountant, Ohio')).toBeUndefined()
  })
  test('CPA beside a figure is the marketing metric', () => {
    expect(names('I kept CPA under $40 across four campaigns.', 'Lowered cost per acquisition.')).toBeUndefined()
    expect(names('I am studying for the CPA.', 'Lowered cost per acquisition.')).toBeTruthy()
  })
  test('a word that contains a credential does not hold it', () => {
    expect(names('Your unit runs PALS drills.', 'Worked with school principals.')).toBeTruthy()
    expect(names('Series 6 is the licence the desk needs.', 'Passed the Series 63.')).toBeTruthy()
    expect(names('ACLS is required.', 'acls certified, 2024')).toBeUndefined()
  })
  test('an endorsement the resume writes with its letter code is held', () => {
    expect(names('I drive on my Class A with the tanker endorsement.', 'CDL Class A, Tanker (N) endorsement')).toBeUndefined()
    expect(names('I hold the Tanker (N) endorsement.', 'CDL Class A, tanker endorsement')).toBeUndefined()
    expect(names('I have a hazmat endorsement.', 'CDL Class A, Tanker (N) endorsement')).toBeTruthy()
  })
  test('no held text, no check', () => {
    expect(lintLetter('Dear Hiring Manager,\n\nASME work.\n\nKind regards,\nSam').violations.some((v) => v.startsWith('Names a credential'))).toBe(false)
  })
})

// Sentences from run 47205612576 (#453).
describe('a term only the posting names, in a sentence about the applicant (#453)', () => {
  const flagged = (line: string, terms: string[]) => unshownSentences(`Dear Hiring Manager,\n\n${line}\n\nKind regards,\n\nSam`, terms, 'Hartwell Grant LLP')

  test.each([
    ["With volume like that behind me, the size of a diligence set in iManage won't be what's new.", 'iManage'],
    ["Restocking Pyxis cabinets rests on a count matching the record, and that's how I handle the safe.", 'Pyxis'],
    ['I charted in Cerner for three years, and your unit interests me.', 'Cerner'],
    ["I'm eager to bring my Cerner charting to your unit.", 'Cerner'],
    ['Your unit charts in Cerner, and so do I.', 'Cerner'],
  ])('is found: %s', (line, term) => {
    expect(flagged(line, [term])).toEqual([line])
  })

  test.each([
    ["For state, I used Zustand in OpenShelf, and I'm keen to work with Redux at storefront scale.", 'Redux'],
    ['I gathered requirements from six department leads and tracked delivery in Jira, which Hartwell\'s Agile teams use for their stories.', 'Agile'],
    ['Hartwell runs its closings through iManage.', 'iManage'],
    ['After two years on the unit I moved to charge nurse.', 'After'],
    ['The role means working $250K+ deals, which is the step up I want.', '250K+'],
    ["I'd welcome an interview to talk about how your DC tracks accuracy.", 'DC'],
  ])('is left alone: %s', (line, term) => {
    expect(flagged(line, [term])).toEqual([])
  })
})
