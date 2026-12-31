import { describe, expect, it } from 'vitest'
import { EMPTY_LOG, FIELDS, asksFor, blank, inWeek, missing, parseLog, perWeek, printedFields, shiftDays, shownFields, stateRule, toCsv, weekOf, type Entry } from './work-search-log'
import { STATES } from './work-search-states'

const entry = (over: Partial<Entry> = {}): Entry => ({ ...blank('2027-01-05'), id: 'a', employer: 'Harbor & Pine', ...over })
const keys = (e: Entry, state: string) => shownFields(e, state).map((f) => f.key)

describe('states', () => {
  it('lists every state and DC once, in order, each with a link to a source', () => {
    const names = STATES.map((s) => s.name)
    expect(new Set(names).size).toBe(51)
    expect(names).toEqual([...names].sort())
    for (const s of STATES) {
      expect(s.links.length, s.name).toBeGreaterThan(0)
      for (const [, href] of s.links) expect(href, s.name).toMatch(/^https:\/\//)
    }
  })

  it('asks only for details the log has a box for, and says so when a list could not be read', () => {
    for (const s of STATES) {
      if (!s.asks) expect(s.note, s.name).toBeTruthy()
      else for (const key of `${s.asks} ${s.other ?? ''}`.trim().replace(/[?!]/g, '').split(/[ |]/)) expect(key === 'contact' || key in FIELDS, `${s.name}: ${key}`).toBe(true)
    }
  })
})

it('counts states by weekly number, as the guide’s text and picture say', () => {
  expect([5, 4, 3, 2, 1, 0].map((n) => STATES.filter((s) => perWeek(s) === n).length)).toEqual([8, 6, 17, 10, 5, 5])
  expect(STATES.filter((s) => perWeek(s) === 5).map((s) => s.name)).toEqual(['Arkansas', 'Florida', 'Idaho', 'Kentucky', 'Louisiana', 'Nebraska', 'Oregon', 'Texas'])
})

describe('missing', () => {
  it('names each detail Virginia’s written rule requires', () => {
    expect(missing(entry({ method: 'Phone' }), 'Virginia')).toEqual(['address', 'phone', 'email or web address', 'person you contacted', 'job title or type of work', 'result'])
    expect(missing(entry({ method: 'Online' }), 'Virginia')).toContain('email or web address')
    expect(missing(entry({ method: 'Phone', address: '1 Pine St', phone: '555-0100', email: 'a@b.example', person: 'Dana Lee', job: 'Clerk', result: 'Not hired' }), 'Virginia')).toEqual([])
  })

  it('names each detail on the Texas form', () => {
    expect(missing(entry({ method: 'In person' }), 'Texas')).toEqual(['job title or type of work', 'address or email or web address', 'phone', 'person you contacted', 'result'])
  })

  it('asks North Carolina for the detail that matches how contact was made', () => {
    expect(missing(entry({ method: 'Phone' }), 'North Carolina')).toEqual(['phone'])
    expect(missing(entry({ method: 'Online' }), 'North Carolina')).toEqual(['web address'])
    expect(missing(entry({ method: 'In person', address: '1 Pine St' }), 'North Carolina')).toEqual([])
    expect(missing(entry(), 'North Carolina')).toEqual(['how you did it'])
    expect(missing(entry({ method: 'Video call' }), 'Oklahoma')).toContain('web address')
    for (const method of FIELDS.method.options) expect(missing(entry({ method }), 'North Carolina'), method).toHaveLength(1)
  })

  it('asks for the place and what you did at an event, and not for a job title', () => {
    const fair = entry({ activity: 'Job fair or networking event', employer: 'County job fair' })
    expect(missing(fair, 'Virginia')).toEqual(['where it was or web address', 'what you did there'])
    expect(keys(fair, 'Virginia')).not.toContain('job')
  })

  it('asks for more at an event in the states whose forms do', () => {
    const fair = entry({ activity: 'Job fair or networking event', notes: 'Met two employers', address: '1 Pine St' })
    expect(missing(fair, 'Pennsylvania')).toEqual(['person you contacted', 'phone or email'])
    expect(missing(fair, 'Washington')).toEqual(['proof you kept'])
    expect(missing(fair, 'Texas')).toEqual(['job title or type of work', 'how you did it', 'result'])
    expect(missing(fair, 'Rhode Island')).toEqual(['person you contacted', 'phone', 'result'])
  })

  it('asks for a contact name only when there was a person to name, except in Rhode Island', () => {
    expect(missing(entry({ method: 'Online' }), 'Texas')).not.toContain('person you contacted')
    expect(missing(entry(), 'Virginia')).toContain('person you contacted')
    expect(missing(entry({ method: 'Online' }), 'Rhode Island')).toContain('person you contacted')
  })

  it('asks Montana for a confirmation number by email or online, and a web address only online', () => {
    const base = { address: '1 Pine St', phone: '555-0100', person: 'Dana Lee', job: 'Clerk', result: 'No answer yet' }
    expect(missing(entry({ ...base, method: 'Online' }), 'Montana')).toEqual(['web address', 'confirmation number'])
    expect(missing(entry({ ...base, method: 'Email' }), 'Montana')).toEqual(['email', 'confirmation number'])
    expect(missing(entry({ ...base, method: 'In person' }), 'Montana')).toEqual([])
  })

  it('names a detail once when an either-or group already covers it', () => {
    expect(missing(entry({ method: 'In person' }), 'Michigan')).toEqual(['address', 'job title or type of work or job number', 'result'])
    expect(missing(entry({ method: 'Online' }), 'Utah').filter((m) => m.includes('web address'))).toEqual(['web address'])
  })

  it('says nothing when no state is chosen or its list is unknown', () => {
    expect(missing(entry(), '')).toEqual([])
    expect(missing(entry(), 'Alabama')).toEqual([])
  })
})

describe('shownFields', () => {
  it('shows the unusual boxes only to the states that ask for them', () => {
    expect(keys(entry(), 'Illinois')).toEqual(expect.arrayContaining(['pay', 'hours']))
    expect(keys(entry(), 'Iowa')).toEqual(expect.arrayContaining(['occupation', 'interest']))
    expect(keys(entry(), 'Virginia')).toContain('fax')
    expect(keys(entry(), 'Ohio')).not.toContain('pay')
  })

  it('says which boxes are either-or and which may be left blank', () => {
    const notes = (e: Entry, state: string) => Object.fromEntries(shownFields(e, state).map((f) => [f.key, f.note]))
    expect(notes(entry(), 'Virginia')).toMatchObject({ phone: '', email: 'or web address', web: 'or email', fax: 'if any', notes: 'if any' })
    expect(notes(entry(), 'Utah')).toMatchObject({ web: 'or another contact detail', phone: 'or another contact detail' })
    expect(notes(entry({ method: 'Online' }), 'Utah').web).toBe('')
    expect(notes(entry({ method: 'Online' }), 'Virginia').person).toBe('if any')
    expect(notes(entry({ method: 'Phone' }), 'Virginia').person).toBe('')
    const fair = entry({ activity: 'Job fair or networking event' })
    expect(notes(fair, 'Virginia')).toMatchObject({ person: 'if any', address: 'or web address', notes: '' })
    expect(notes(fair, 'Virginia')).not.toHaveProperty('method')
    expect(notes(fair, 'Texas').method).toBe('')
  })

  it('keeps a filled box on screen after the state changes', () => {
    expect(keys(entry({ pay: '$22 an hour' }), 'Ohio')).toContain('pay')
    expect(shownFields(entry(), 'Ohio', ['pay']).map((f) => f.key)).toContain('pay')
  })
})

it('prints what is filled in, plus a line for each detail the state still needs', () => {
  expect(printedFields(entry({ method: 'Online', web: 'harborpine.example', job: 'Clerk' }), 'Virginia')).toEqual(['date', 'activity', 'job', 'method', 'address', 'phone', 'web', 'result'])
  expect(printedFields(entry(), 'Alabama')).toEqual(['date', 'activity'])
})

it('describes a state’s list in words', () => {
  expect(asksFor('North Carolina')).toBe('Date, employer, how you did it, the address, phone, email or web address you used')
  expect(asksFor('Texas')).toContain('one contact detail (address, email or web address), phone')
  expect(asksFor('Alabama')).toBe('')
})

describe('weekOf', () => {
  it('starts on Sunday, or on Monday in New York', () => {
    expect(weekOf('2027-01-05', 'Texas')).toEqual({ start: '2027-01-03', end: '2027-01-09' })
    expect(weekOf('2027-01-05', 'New York')).toEqual({ start: '2027-01-04', end: '2027-01-10' })
    expect(weekOf('2027-01-03', '').start).toBe('2027-01-03')
    expect(weekOf('2027-01-03', 'New York').start).toBe('2026-12-28')
  })

  it('crosses a year end and a clock change', () => {
    expect(weekOf('2027-01-01', '')).toEqual({ start: '2026-12-27', end: '2027-01-02' })
    expect(shiftDays('2027-03-13', 7)).toBe('2027-03-20')
    expect(shiftDays('2027-11-06', 1)).toBe('2027-11-07')
  })
})

describe('inWeek', () => {
  it('keeps only that week, oldest first', () => {
    const entries = [entry({ id: 'late', date: '2027-01-09' }), entry({ id: 'next', date: '2027-01-10' }), entry({ id: 'early', date: '2027-01-03' })]
    expect(inWeek(entries, weekOf('2027-01-05', '')).map((e) => e.id)).toEqual(['early', 'late'])
  })
})

describe('parseLog', () => {
  it('reads back what was saved', () => {
    const log = { state: 'Virginia', entries: [entry()] }
    expect(parseLog(JSON.stringify(log))).toEqual(log)
  })

  it('starts empty on nothing or damage, and drops only the damaged entries', () => {
    expect(parseLog(null)).toEqual(EMPTY_LOG)
    expect(parseLog('{oops')).toEqual(EMPTY_LOG)
    expect(parseLog('null')).toEqual(EMPTY_LOG)
    expect(parseLog(JSON.stringify({ state: 'Atlantis', entries: [entry(), null, { id: 'b', date: 'soon', employer: 'X' }] }))).toEqual({ state: '', entries: [entry()] })
  })
})

describe('toCsv', () => {
  it('writes the state’s columns and a row per entry, oldest first, with a byte order mark so Excel reads accents', () => {
    const csv = toCsv([entry({ date: '2027-01-10', employer: 'Café Sol', method: 'Online', web: 'cafesol.example' }), entry({ method: 'Phone', phone: '555-0100' })], 'North Carolina')
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv.slice(1).split('\r\n')).toEqual([
      'Week ending,Date,What you did,"Employer, event or agency",How you did it,Phone,Web address,Notes',
      '2027-01-09,2027-01-05,Applied for a job,Harbor & Pine,Phone,555-0100,,',
      '2027-01-16,2027-01-10,Applied for a job,Café Sol,Online,,cafesol.example,',
      '',
    ])
  })

  it('never drops a box that has something in it', () => {
    expect(toCsv([entry({ pay: '$22 an hour' })], 'Ohio')).toContain('$22 an hour')
  })

  it('keeps every digit of a job number, and leaves other numbers alone', () => {
    const csv = toCsv([entry({ jobId: '00123', phone: '5550100', confirmation: '12345678901234567' })], '')
    expect(csv).toContain(",'00123,")
    expect(csv).toContain(",'12345678901234567,")
    expect(csv).toContain(',5550100,')
    expect(toCsv([entry({ jobId: '12345E10' })], '')).toContain(",'12345E10,")
  })

  it('quotes commas, quotes and line breaks', () => {
    expect(toCsv([entry({ employer: 'Pine, "Harbor"\nInc' })], '')).toContain('"Pine, ""Harbor""\nInc"')
  })

  it('stops a pasted formula from running in a spreadsheet, including one Excel reads in a phone number', () => {
    const csv = toCsv([entry({ employer: '=HYPERLINK("x")', job: '@SUM(A1)', phone: '+1-555-010-0100', notes: "-1+cmd|'x'!A0" })], '')
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`)
    expect(csv).toContain("'@SUM(A1)")
    expect(csv).toContain(",'+1-555-010-0100,")
    expect(csv).toContain("'-1+cmd")
  })
})

it('has a rule for the state a reader picks', () => {
  expect(stateRule('Texas')?.week).toBe('5 in most counties')
})
