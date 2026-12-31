import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { decodeList, FIELDS, guessColumns, hasHeader, parseTable, readDates, readJobs, readStage, toTable, type Columns } from './import-jobs'

const TODAY = new Date(2027, 0, 5, 12)
const NONE: Columns = { title: null, company: null, link: null, date: null, stage: null }

describe('parseTable', () => {
  it.each([
    ['commas', 'Title,Company\nOffice Manager,Harbor & Pine'],
    ['tabs', 'Title\tCompany\nOffice Manager\tHarbor & Pine'],
    ['semicolons', 'Title;Company\nOffice Manager;Harbor & Pine'],
    ['Windows line ends', 'Title,Company\r\nOffice Manager,Harbor & Pine\r\n'],
    ['old Mac line ends', 'Title,Company\rOffice Manager,Harbor & Pine'],
    ['a line that names the separator', 'sep=,\r\nTitle,Company\r\nOffice Manager,Harbor & Pine'],
    ['a byte order mark', '\uFEFFTitle,Company\nOffice Manager,Harbor & Pine'],
    ['blank lines', '\n\nTitle,Company\n\n,\n  \nOffice Manager,Harbor & Pine\n\n'],
    ['quotes round everything', '"Title","Company"\n"Office Manager","Harbor & Pine"'],
  ])('reads %s', (_, text) => {
    expect(parseTable(text)).toEqual([['Title', 'Company'], ['Office Manager', 'Harbor & Pine']])
  })

  it('keeps separators, line breaks and doubled quotes inside quoted fields', () => {
    expect(parseTable('Title,Company,Notes\n"Manager, Office","Harbor ""H&P"" Pine","Call Pat.\nThen, email."\nClerk,Fernhill,'))
      .toEqual([['Title', 'Company', 'Notes'], ['Manager, Office', 'Harbor "H&P" Pine', 'Call Pat.\nThen, email.'], ['Clerk', 'Fernhill', '']])
  })

  it('a quote that opens nothing is just a character, so no row goes missing', () => {
    expect(parseTable('"Rockstar" clerk\tFernhill\n"Team lead\tHarbor & Pine\nClerk\t5" Pipes'))
      .toEqual([['"Rockstar" clerk', 'Fernhill'], ['"Team lead', 'Harbor & Pine'], ['Clerk', '5" Pipes']])
  })

  it('commas inside pasted cells do not split a spreadsheet row', () => {
    expect(parseTable('Manager, Office, Nights\tHarbor & Pine, Inc.')).toEqual([['Manager, Office, Nights', 'Harbor & Pine, Inc.']])
  })

  it('commas inside a semicolon list do not split it', () => {
    expect(parseTable('Title;Company;City\nClerk;Fernhill;Toronto, ON\nCook;Harbor & Pine;Boston, MA')[1]).toEqual(['Clerk', 'Fernhill', 'Toronto, ON'])
  })

  it('short rows are filled out, so every row has every column', () => {
    expect(parseTable('Title,Company,Link\nClerk,Fernhill')[1]).toEqual(['Clerk', 'Fernhill', ''])
  })

  it('reads its own output back, whatever is in the cells', () => {
    const rows = [['Title', 'Company'], ['Manager\nNights', 'Harbor "H&P"\tPine'], ['"Lead" clerk', 'Fernhill, Inc.']]
    expect(parseTable(toTable(rows))).toEqual(rows)
  })

  it('has nothing to show for an empty list', () => expect(parseTable(' \n\n')).toEqual([]))
})

describe('decodeList', () => {
  const bytes = (...b: number[]) => new Uint8Array(b).buffer
  it('reads UTF-8, the older Windows encoding Excel still saves, and UTF-16', () => {
    expect(decodeList(new TextEncoder().encode('\uFEFFCafé').buffer as ArrayBuffer)).toBe('Café')
    expect(decodeList(bytes(0x43, 0x61, 0x66, 0xe9))).toBe('Café')
    expect(decodeList(bytes(0xff, 0xfe, 0x43, 0, 0xe9, 0))).toBe('Cé')
  })
  it('knows a file that is not text', () => {
    expect(decodeList(bytes(0x50, 0x4b, 3, 4, 0, 0))).toBeNull()
    expect(decodeList(bytes(0xd0, 0xcf, 0x11, 0xe0, 0, 0))).toBeNull()
  })
})

describe('guessing the columns', () => {
  const guess = (...rows: string[][]) => {
    const header = hasHeader(rows)
    return { header, columns: guessColumns(rows, header) }
  }

  it.each([
    [['Job Title', 'Company', 'Job URL', 'Date Applied', 'Status'], { title: 0, company: 1, link: 2, date: 3, stage: 4 }],
    [['Employer', 'Position', 'Link', 'Created', 'List'], { company: 0, title: 1, link: 2, date: 3, stage: 4 }],
    [['company_name', 'role', 'created_at', 'applied_at', 'stage', 'job_link'], { company: 0, title: 1, date: 3, stage: 4, link: 5 }],
    [['Company', 'Company Website', 'Job Title', 'Location', 'Notes'], { company: 0, title: 2, link: null, date: null, stage: null }],
    [['jobTitle', 'companyName', 'dateApplied'], { title: 0, company: 1, link: null, date: 2, stage: null }],
    [['Job Title (required)', 'Company (required)', 'Date Applied (MM/DD/YYYY)'], { title: 0, company: 1, link: null, date: 2, stage: null }],
    [['Hiring Company', 'Title'], { company: 0, title: 1, link: null, date: null, stage: null }],
    [['ID', 'Organization', 'Role title', 'Posting', 'Interview date', 'Date'], { company: 1, title: 2, link: 3, date: 5, stage: null }],
  ])('%j', (header, columns) => {
    const values: Record<string, string> = { title: 'Office Manager', company: 'Harbor & Pine', link: 'https://jobs.lever.co/harborpine/1', date: '2026-12-01', stage: 'Applied' }
    const row = header.map((_, i) => values[FIELDS.find((f) => (columns as Record<string, number | null>)[f] === i) ?? ''] ?? 'x')
    expect(guess(header, row)).toEqual({ header: true, columns })
  })

  it('an Applied column of yes and no is not a date', () => {
    expect(guess(['Title', 'Company', 'Applied', 'Date'], ['Clerk', 'Fernhill', 'Yes', '2026-12-01']).columns.date).toBe(3)
  })

  it('a date column is found by name when its first rows are blank or none can be read', () => {
    const wishes = Array.from({ length: 60 }, (_, i) => [`Clerk ${i}`, 'Fernhill', ''])
    expect(guess(['Title', 'Company', 'Date Applied'], ...wishes, ['Cook', 'Fernhill', '2026-01-02']).columns.date).toBe(2)
    expect(guess(['Title', 'Company', 'Date Applied'], ['Cook', 'Fernhill', '3 weeks ago'], ['Clerk', 'Fernhill', '46000']).columns.date).toBe(2)
    expect(guess(['Title', 'Company', 'Applied'], ['Cook', 'Fernhill', 'Yes']).columns.date).toBeNull()
  })

  it('reads a list without a header from what is in it', () => {
    const rows = [['Harbor & Pine', 'Office Manager', 'Applied', '2026-12-01', 'https://jobs.lever.co/harborpine/1'], ['Fernhill', 'Sales Assistant', 'Rejected', '2026-12-02', 'https://jobs.lever.co/fernhill/2']]
    expect(guess(...rows)).toEqual({ header: false, columns: { title: 1, company: 0, link: 4, date: 3, stage: 2 } })
  })

  it('a salary column is not taken for the stage', () => {
    expect(guess(['Office Manager', 'Harbor & Pine', '52000', 'Rejected'], ['Clerk', 'Fernhill', '48000', 'Interview'])).toMatchObject({ header: false, columns: { title: 0, company: 1, stage: 3 } })
  })

  it('numbers and blank columns are never a title or a company', () => {
    expect(guess(['12', 'Harbor & Pine', 'Office Manager'], ['13', 'Fernhill', 'Receptionist']).columns).toMatchObject({ title: 2, company: 1 })
    expect(guess(['', 'Harbor & Pine', 'Office Manager']).columns).toMatchObject({ title: 2, company: 1 })
    expect(guess(['12', '40'], ['13', '41']).columns).toMatchObject({ title: null, company: null })
  })

  it('a first row of unknown names is still names when a column under it holds only numbers, dates or links', () => {
    expect(guess(['Ref', 'Who', 'What'], ['12', 'Harbor & Pine', 'Office Manager'])).toMatchObject({ header: true, columns: { title: 2, company: 1 } })
    expect(guess(['Where', 'What', 'When'], ['Fernhill', 'Clerk', '2026-12-01'], ['Cedar Market', 'Cook', ''])).toMatchObject({ header: true, columns: { title: 1, company: 0, date: 2 } })
    expect(guess(['Place', 'Work', 'Web'], ['Fernhill', 'Clerk', 'https://a.example/1'])).toMatchObject({ header: true, columns: { link: 2 } })
  })

  it('a first job without a readable date is not taken for names', () => {
    expect(guess(['Office Manager', 'Harbor & Pine', 'last week'], ['Clerk', 'Fernhill', '2026-12-01']).header).toBe(false)
    expect(guess(['Barista', 'Blue Cup', ''], ['Clerk', 'Fernhill', '2026-12-01']).header).toBe(false)
  })

  it.each([
    [['Barista', 'Blue Cup', 'last week'], ['Clerk', 'Fernhill', '2026-12-01'], ['Cook', 'Cedar', '2026-12-02']],
    [['Electrician', 'Volt Co', 'Not listed'], ['Welder', 'Fernhill', '$24.50'], ['Cook', 'Cedar', '$18']],
    [['Barista', 'Blue Cup', 'Referral'], ['Server', 'Fernhill', 'https://a.example/1'], ['Cook', 'Cedar', 'https://a.example/2']],
    [['Barista', 'Blue Cup', 'Applied', 'In person'], ['Server', 'Fernhill', 'Applied', 'https://a.example/1']],
  ])('a real first job stays a job: %j', (...rows) => expect(guess(...rows).header).toBe(false))

  it.each([
    [[['Job Title', 'Location', 'Date Applied'], ['Barista', 'Austin', '2026-12-01']], { title: 0, company: null }],
    [[['City', 'Company', 'What'], ['Austin', 'Blue Cup', 'Clerk'], ['Austin', 'Fernhill', 'Office Manager']], { title: 2, company: 1 }],
    [[['Position', 'Store', 'Interview date'], ['Barista', 'Blue Cup', '2026-12-10']], { title: 0, company: null, date: null }],
    [[['Company', 'What'], ['Blue Cup', 'Barista']], { title: null, company: 0 }],
    [[['Where', 'What', 'Applied'], ['Fernhill', 'Clerk', '2026-12-01']], { title: 1, company: 0, date: 2 }],
  ])('a column whose name we only half know is left to the person: %j', (rows, columns) => expect(guess(...rows)).toMatchObject({ header: true, columns }))

  it.each([['Operations'], ['Spoke to the manager'], ['Dana Reed, Recruiter']])('a third column saying %j does not become the title', (third) => {
    expect(guess(['Office Manager', 'Harbor & Pine', third], ['Barista', 'Blue Cup', third]).columns).toMatchObject({ title: 0, company: 1 })
  })

  it('a rating like 4/5 is not taken for the date when another column has whole dates', () => {
    expect(guess(['Office Manager', 'Harbor & Pine', '4/5', '2026-12-01'], ['Clerk', 'Fernhill', '3/5', '2026-12-02']).columns.date).toBe(3)
    expect(guess(['Office Manager', 'Harbor & Pine', '12/1'], ['Clerk', 'Fernhill', '12/2']).columns.date).toBe(2)
  })

  it('a job called Position Classifier in the first row is a job, not a header', () => {
    expect(hasHeader([['Position Classifier', 'Harbor & Pine'], ['Clerk', 'Fernhill']])).toBe(false)
  })
})

describe('readDates', () => {
  const read = (values: string[], usual: 'month' | 'day' = 'month', chosen: 'month' | 'day' | null = null) => readDates(values, usual, chosen, TODAY)
  const days = (values: string[]) => read(values).dates.map((d) => ('day' in d ? d.day : d.problem))

  it.each(['2026-03-04', '2026/3/4', '2026.03.04', '2026-03-04 09:15', '2026-03-04T09:15:00', 'Mar 4, 2026', 'March 4th, 2026', 'march 4 2026', '4 March 2026', '4-Mar-26', '4-Mar-2026', 'Wed, Mar 4, 2026', 'Wednesday 4th March 2026', 'Mar 4, 2026, 9:15 AM', 'Mar 4, 2026 at 9:15 AM', '4. Mar 2026', 'Mar. 4 2026'])('%s', (value) => {
    expect(read([value])).toEqual({ dates: [{ day: '2026-03-04' }], order: 'month', settled: false, unsure: null })
  })

  it('a time with a zone lands on the day it was here', () => {
    const at = new Date(2026, 2, 4, 23, 30)
    expect(days([at.toISOString()])).toEqual(['2026-03-04'])
  })

  it.each(['2026-03-04T00:00:00.000Z', '2026-03-04T00:00:00Z', '2026-03-04T00:00:00+00:00', '2026-03-04T00:00Z', '2026-03-04 00:00:00Z', '2026-03-04 00:00:00+00:00'])('%s is a day saved without a time, so it stays that day everywhere', (value) => {
    expect(days([value])).toEqual(['2026-03-04'])
  })

  it('one row settles the whole column', () => {
    expect(read(['03/04/2026', '25/12/2026'])).toMatchObject({ dates: [{ day: '2026-04-03' }, { day: '2026-12-25' }], order: 'day', unsure: null })
    expect(read(['03/04/26', '12/25/26'], 'day')).toMatchObject({ dates: [{ day: '2026-03-04' }, { day: '2026-12-25' }], order: 'month', unsure: null })
  })

  it('a day still to come is only a hint: it starts on the other reading, asks, and does as it is told', () => {
    expect(read(['04/01/2027', '03/04/2026'])).toEqual({ dates: [{ day: '2027-01-04' }, { day: '2026-04-03' }], order: 'day', settled: false, unsure: '04/01/2027' })
    expect(read(['04/01/2027', '03/04/2026'], 'month', 'month')).toEqual({ dates: [{ problem: 'future' }, { day: '2026-03-04' }], order: 'month', settled: false, unsure: '04/01/2027' })
  })

  it('an answer already given stands, whatever other rows say', () => {
    expect(read(['03/04/2026', '25/11/2026'], 'month', 'month')).toMatchObject({ dates: [{ day: '2026-03-04' }, { day: '2026-11-25' }], order: 'month', unsure: '03/04/2026' })
  })

  it('when no row settles it, it says so and reads them as asked', () => {
    expect(read(['03/04/2026', '05/06/2026'], 'month')).toEqual({ dates: [{ day: '2026-03-04' }, { day: '2026-05-06' }], order: 'month', settled: false, unsure: '03/04/2026' })
    expect(read(['03/04/2026', '05/06/2026'], 'day')).toEqual({ dates: [{ day: '2026-04-03' }, { day: '2026-06-05' }], order: 'day', settled: false, unsure: '03/04/2026' })
  })

  it('a day and month that match need no question', () => expect(read(['05/05/2026']).unsure).toBeNull())

  it('rows that disagree are each read the only way they can be, and the rest are asked about', () => {
    expect(read(['25/12/2026', '12/25/2026', '03/04/2026'])).toEqual({ dates: [{ day: '2026-12-25' }, { day: '2026-12-25' }, { day: '2026-03-04' }], order: 'month', settled: false, unsure: '03/04/2026' })
  })

  it('a date without a year is the last one there was, and says it was guessed', () => {
    expect(read(['12-Nov', 'Jan 4', 'Jan 6']).dates).toEqual([{ day: '2026-11-12', noYear: true }, { day: '2027-01-04', noYear: true }, { day: '2026-01-06', noYear: true }])
  })

  it('month and day in numbers without a year work the same way, and still ask which is which', () => {
    expect(read(['12/28', '1/4'])).toEqual({ dates: [{ day: '2026-12-28', noYear: true }, { day: '2027-01-04', noYear: true }], order: 'month', settled: true, unsure: null })
    expect(read(['3/4'])).toMatchObject({ dates: [{ day: '2026-03-04', noYear: true }], unsure: '3/4' })
  })

  it('a two-digit year from long ago is not a date, and does not decide the order for the others', () => {
    expect(read(['26-03-04', '03/04/2026'])).toEqual({ dates: [{ problem: 'unreadable' }, { day: '2026-03-04' }], order: 'month', settled: false, unsure: '03/04/2026' })
    expect(days(['4 Mar 04', '3/4/17'])).toEqual(['unreadable', '2017-03-04'])
  })

  it('empty is not a problem, and nothing impossible or still to come gets a date', () => {
    expect(days(['', 'N/A', '-', '2026-02-30', '31/31/2026', 'last week', '13', '2027-01-06', '01/01/1900', 'Mar 4, 20261']))
      .toEqual(['', '', '', 'unreadable', 'unreadable', 'unreadable', 'unreadable', 'future', 'unreadable', 'unreadable'])
  })
})

describe('readStage', () => {
  it.each([
    ['Applied', 'applied'], ['', 'applied'], ['Submitted', 'applied'],
    ['Interview', 'interviewing'], ['Interviewing', 'interviewing'], ['Phone screen', 'interviewing'], ['2nd Interview', 'interviewing'],
    ['Offer', 'offer'], ['Offered', 'offer'], ['Accepted', 'offer'],
    ['Rejected', 'closed'], ['Withdrawn', 'closed'], ['I withdrew', 'closed'], ['Declined', 'closed'], ['ARCHIVED', 'closed'], ['Closed', 'closed'], ['Offer declined', 'closed'], ['Rejected after interview', 'closed'], ['Not selected', 'closed'], ['No response', 'closed'], ['Not accepted', 'closed'], ['No offer', 'closed'], ['No response yet', 'applied'], ['No interview yet', 'applied'], ['Applied, no interview yet', 'applied'], ['No offer yet', 'applied'], ['Interviewed, no offer yet', 'interviewing'], ['Interview - no response yet', 'interviewing'],
    ['Saved', 'saved'], ['Wishlist', 'saved'], ['Wish list', 'saved'], ['Bookmarked', 'saved'], ['Recently viewed', 'saved'], ['To apply', 'saved'], ['Not applied', 'saved'], ["Haven't applied", 'saved'], ['Not submitted', 'saved'], ['Unapplied', 'saved'], ['Applying', 'saved'], ['Did not apply', 'saved'], ["Didn't apply", 'saved'], ['Will apply', 'saved'], ['Apply later', 'saved'], ['Not yet submitted', 'saved'], ['Did not submit', 'saved'], ['Havent applied', 'saved'],
    ['Interview, need to submit portfolio', 'interviewing'], ['Phone screen (did not submit portfolio)', 'interviewing'], ['Offer: have to submit paperwork', 'offer'], ['Applied, will submit references', 'applied'],
    ['No interviews yet', 'applied'], ['Applied, no responses yet', 'applied'], ['No replies yet', 'applied'], ['No offers yet', 'applied'],
    ['Phase 2', null], ['3', null],
  ])('%j is %j', (text, stage) => expect(readStage(text)).toBe(stage))
})

describe('readJobs', () => {
  const ALL: Columns = { title: 0, company: 1, link: 2, date: 3, stage: 4 }
  const LINK = 'https://jobs.lever.co/harborpine/1'
  const one = (row: string[], columns = ALL) => readJobs([row], columns, 'month', null, TODAY).jobs[0]

  it('a good row is ready to send', () => {
    expect(one([' Office  Manager\n(nights) ', 'Harbor & Pine', 'jobs.lever.co/harborpine/1', '2026-12-01', 'Phone screen']))
      .toMatchObject({ title: 'Office Manager (nights)', company: 'Harbor & Pine', url: LINK, day: '2026-12-01', stage: 'interviewing', kind: 'ready', notes: [] })
  })

  it('only a title and company are needed, and a row with no date says it will be today', () => {
    expect(one(['Clerk', 'Fernhill'], { ...NONE, title: 0, company: 1 })).toMatchObject({ kind: 'ready', url: '', day: '', stage: 'applied', notes: ['No date, so it will say applied today'] })
  })

  it.each([
    [['', 'Fernhill', LINK, '', ''], 'No job title'],
    [['Clerk', ' ', LINK, '', ''], 'No company'],
    [['', '', LINK, '', ''], 'No job title', 'No company'],
    [['Clerk', 'Fernhill', 'javascript:alert(1)', '', ''], "The link isn't a web address"],
    [['Clerk', 'Fernhill', 'data:text/html,hi', '', ''], "The link isn't a web address"],
    [['Clerk', 'Fernhill', `https://a.example/${'a'.repeat(2_048)}`, '', ''], 'The link is too long'],
    [['Clerk', 'Fernhill', '', 'last week', ''], `We can't read the date "last week"`],
    [['Clerk', 'Fernhill', '', '2027-02-01', ''], 'The date is in the future'],
    [['a'.repeat(201), 'Fernhill', '', '', ''], 'The job title is over 200 characters'],
    [['Clerk', 'a'.repeat(201), '', '', ''], 'The company is over 200 characters'],
    [['Cl\u0081erk', 'Fernhill', '', '', ''], "The job title has a character we can't save"],
  ])("%j can't be added: %s", (row, ...problems) => {
    expect(one(row)).toMatchObject({ kind: 'problem', notes: problems, fix: problems.map((p) => FIELDS.find((f) => p.includes(f))) })
  })

  it('the example file reads as it says, with every column found', () => {
    const rows = parseTable(readFileSync(join(__dirname, '../public/import-example.csv'), 'utf8'))
    const columns = guessColumns(rows, hasHeader(rows))
    expect(columns).toEqual(ALL)
    expect(readJobs(rows.slice(1), columns, 'month', null, TODAY).jobs.map((j) => [j.kind, j.stage, j.day, j.notes])).toEqual([
      ['ready', 'interviewing', '2026-12-01', []], ['ready', 'applied', '2026-11-20', []], ['ready', 'closed', '2026-11-12', []],
    ])
  })

  it('a saved job waits for a tick, and would go under Applied', () => {
    expect(one(['Clerk', 'Fernhill', '', '2026-12-01', 'Wishlist'])).toMatchObject({ kind: 'saved', stage: 'applied', notes: ['Marked "Wishlist"'] })
  })

  it("a stage we don't know goes under Applied and says so", () => {
    expect(one(['Clerk', 'Fernhill', '', '2026-12-01', 'Phase 2'])).toMatchObject({ kind: 'ready', stage: 'applied', notes: [`We don't know the stage "Phase 2", so it goes under Applied`] })
  })

  it('a placeholder in an optional column is the same as empty', () => {
    expect(one(['Clerk', 'Fernhill', 'N/A', '-', 'n/a'])).toMatchObject({ kind: 'ready', url: '', day: '', stage: 'applied' })
  })
})
