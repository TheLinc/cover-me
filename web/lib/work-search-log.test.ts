import { describe, expect, it } from 'vitest'
import { EMPTY_LOG, inWeek, parseLog, shiftDays, toCsv, weekOf, type Entry } from './work-search-log'

const entry = (over: Partial<Entry> = {}): Entry => ({
  id: 'a', date: '2027-01-05', employer: 'Harbor & Pine', job: 'Office manager', contact: 'Ana Ruiz', method: 'Online', result: 'Applied', ...over,
})

describe('weekOf', () => {
  it('starts on the Sunday or Monday on or before the date', () => {
    expect(weekOf('2027-01-05', 0)).toEqual({ start: '2027-01-03', end: '2027-01-09' })
    expect(weekOf('2027-01-05', 1)).toEqual({ start: '2027-01-04', end: '2027-01-10' })
    expect(weekOf('2027-01-03', 0).start).toBe('2027-01-03')
    expect(weekOf('2027-01-03', 1).start).toBe('2026-12-28')
  })

  it('crosses a year end and a clock change', () => {
    expect(weekOf('2027-01-01', 0)).toEqual({ start: '2026-12-27', end: '2027-01-02' })
    expect(shiftDays('2027-03-13', 7)).toBe('2027-03-20')
    expect(shiftDays('2027-11-06', 1)).toBe('2027-11-07')
  })
})

describe('inWeek', () => {
  it('keeps only that week, oldest first', () => {
    const entries = [entry({ id: 'late', date: '2027-01-09' }), entry({ id: 'next', date: '2027-01-10' }), entry({ id: 'early', date: '2027-01-03' })]
    expect(inWeek(entries, weekOf('2027-01-05', 0)).map((e) => e.id)).toEqual(['early', 'late'])
  })
})

describe('parseLog', () => {
  it('reads back what was saved', () => {
    const log = { weekStart: 1 as const, entries: [entry()] }
    expect(parseLog(JSON.stringify(log))).toEqual(log)
  })

  it('starts empty on nothing or damage, and drops only the damaged entries', () => {
    expect(parseLog(null)).toEqual(EMPTY_LOG)
    expect(parseLog('{oops')).toEqual(EMPTY_LOG)
    expect(parseLog('null')).toEqual(EMPTY_LOG)
    expect(parseLog(JSON.stringify({ entries: [entry(), null, { id: 'b', date: 'soon', employer: 'X' }] })).entries).toEqual([entry()])
  })
})

describe('toCsv', () => {
  it('writes a header and a row per entry, oldest first, with a byte order mark so Excel reads accents', () => {
    const csv = toCsv([entry({ date: '2027-01-06', employer: 'Café Sol' }), entry()])
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv.slice(1).split('\r\n')).toEqual([
      'Date,Employer or event,Job title,Contact or job link,How you applied,Result',
      '2027-01-05,Harbor & Pine,Office manager,Ana Ruiz,Online,Applied',
      '2027-01-06,Café Sol,Office manager,Ana Ruiz,Online,Applied',
      '',
    ])
  })

  it('quotes commas, quotes and line breaks', () => {
    expect(toCsv([entry({ employer: 'Pine, "Harbor"\nInc' })])).toContain('"Pine, ""Harbor""\nInc"')
  })

  it('stops a pasted formula from running in a spreadsheet, including one Excel reads in a phone number', () => {
    const csv = toCsv([entry({ employer: '=HYPERLINK("x")', job: '@SUM(A1)', contact: '+1-555-010-0100', result: "-1+cmd|'x'!A0" })])
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`)
    expect(csv).toContain("'@SUM(A1)")
    expect(csv).toContain(",'+1-555-010-0100,")
    expect(csv).toContain("'-1+cmd")
  })
})
