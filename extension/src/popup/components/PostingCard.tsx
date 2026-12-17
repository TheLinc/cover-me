import { useState } from 'react'
import type { JobData } from '../../types'
import indeedIcon from '../../welcome/indeed.png'
import linkedInIcon from '../../welcome/linkedin.png'

const BOARDS = [
  { name: 'LinkedIn jobs', url: 'https://www.linkedin.com/jobs/', icon: linkedInIcon },
  { name: 'Indeed jobs', url: 'https://www.indeed.com/', icon: indeedIcon },
]

function siteOf(url: string) {
  return URL.canParse(url) ? new URL(url).hostname.replace(/^www\./, '') : ''
}

export function CompanyLogo({ logo, name, className }: { logo?: string; name: string; className: string }) {
  const [failed, setFailed] = useState<string>()
  if (logo && failed !== logo) {
    return <img className={className} src={logo} alt="" referrerPolicy="no-referrer" onError={() => setFailed(logo)} />
  }
  return <span className={className} aria-hidden="true">{name.trim().charAt(0).toUpperCase()}</span>
}

const PER: Record<string, string> = { HOUR: 'an hour', DAY: 'a day', WEEK: 'a week', MONTH: 'a month', YEAR: 'a year' }

function pay({ min, max, currency, unit }: NonNullable<JobData['salary']>): string {
  const money = (n: number) => n.toLocaleString('en-US', { ...(currency ? { style: 'currency', currency } : {}), maximumFractionDigits: n % 1 ? 2 : 0 })
  const range = min === undefined ? `Up to ${money(max ?? 0)}` : [min, max].filter((n) => n !== undefined).map(money).join(' to ')
  const per = unit && PER[unit]
  return per ? `${range} ${per}` : range
}

const DAY = 86_400_000
const AGES: [Intl.RelativeTimeFormatUnit, number][] = [['year', 365], ['month', 30], ['week', 7], ['day', 1]]

// A date with no time is the reader's own calendar day (#541).
function calendarDay(date: string, after = 0): Date {
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  return day ? new Date(+day[1], +day[2] - 1, +day[3] + after) : new Date(date)
}

function age(postedAt: string, now: Date): string | undefined {
  const days = Math.floor((now.getTime() - calendarDay(postedAt).getTime()) / DAY)
  if (Number.isNaN(days)) return undefined
  const found = AGES.find(([, size]) => days >= size)
  return `Posted ${found ? new Intl.RelativeTimeFormat('en').format(-Math.floor(days / found[1]), found[0]) : 'today'}`
}

function closing(validThrough: string, now: Date): string | undefined {
  const at = calendarDay(validThrough)
  if (Number.isNaN(at.getTime())) return undefined
  const ends = validThrough.length === 10 ? calendarDay(validThrough, 1) : at
  const shown = at.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  return ends <= now ? `Closing date passed: ${shown}` : `Closes ${shown}`
}

const WORKPLACE = { remote: 'Remote', hybrid: 'Hybrid', onsite: 'On-site' }

const YEARS = /\b(minimum of |at least )?(\d{1,2}) ?(\+|(?:-|–| to ) ?(\d{1,2}))? ?\+? ?years?\b['’]?([ -]old| or older| of age|(?: of)?(?: [\w/&-]+){0,2} experience| of)?/gi
// The employer's own history ("we have over 20 years of experience") is not what it asks for (#541).
const OUR_YEARS = /\b(?:we|we've|we’ve|our \w+)(?: \w+)? (?:over |more than |nearly |almost )?$/i

function experience(description: string): string | undefined {
  for (const match of description.matchAll(YEARS)) {
    const [, floor, n, plus, upTo, rest = ''] = match
    // Without "experience", only a plain "at least 4 years" counts: 16 and up is an age (#541).
    if (!rest.endsWith('experience') && (!floor || rest || Number(n) >= 16)) continue
    if (OUR_YEARS.test(description.slice(Math.max(0, match.index - 30), match.index))) continue
    if (upTo) return `Asks for ${n} to ${upTo} years`
    if (floor || plus) return `Asks for ${n}+ years`
    return `Asks for ${n} ${n === '1' ? 'year' : 'years'}`
  }
  return undefined
}

export function postingFacts(job: JobData, now: Date): string[] {
  const lines = [
    experience(job.description),
    job.posted ?? (job.postedAt && age(job.postedAt, now)),
    job.validThrough && closing(job.validThrough, now),
    job.applicants?.replace(/^be among the first (\d[\d,]*) applicants$/i, 'Fewer than $1 applicants'),
    job.workplace && WORKPLACE[job.workplace],
  ].filter((line): line is string => !!line)
  const paid = job.salary ? pay(job.salary) : job.pay
  if (paid) return [paid, ...lines]
  return lines.length && !MENTIONS_PAY.test(job.description) ? ['Pay not listed', ...lines] : lines
}

// "Pay not listed" must never contradict pay written in the description in any form (#541).
const MENTIONS_PAY = /[$£€¥₹]|\b(?:usd|eur|gbp|cad|aud|salary|compensation|wages?|hourly|per (?:hour|year|annum|month)|an hour|a year|annually)\b/i

export function PostingMain({ job }: { job: JobData }) {
  const site = siteOf(job.url)
  return (
    <div className="posting-main">
      <CompanyLogo logo={job.logo} name={job.company} className="posting-logo" />
      <div className="posting-text">
        <div className="posting-title" title={job.title}>{job.title}</div>
        <div className="posting-meta">{[job.company, site].filter(Boolean).join(' · ')}</div>
      </div>
    </div>
  )
}

// posting: undefined while the tab is read, null when no posting was found (#346).
export default function PostingCard({ posting, onPaste }: { posting: JobData | null | undefined; onPaste: () => void }) {
  if (posting === undefined) {
    return (
      <div className="posting-card posting-reading" aria-busy="true">
        <span className="sr-only">Reading this tab…</span>
        <div className="posting-kicker" aria-hidden="true">This posting</div>
        <div className="posting-main" aria-hidden="true">
          <span className="posting-logo" />
          <div className="posting-text">
            <div className="posting-title"><span className="posting-bar" /></div>
            <div className="posting-meta"><span className="posting-bar short" /></div>
          </div>
        </div>
        <div className="posting-foot" aria-hidden="true"><span className="posting-bar short" /></div>
      </div>
    )
  }

  if (posting === null) {
    return (
      <div className="posting-empty">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="4" />
        </svg>
        <h2 className="posting-empty-title">Couldn't find a job posting here</h2>
        <p className="posting-empty-sub">Some careers pages only show the job once you click. Try anyway, or open a posting on LinkedIn or Indeed.</p>
        <div className="posting-boards">
          {BOARDS.map((b) => (
            <a key={b.url} className="btn btn-secondary btn-sm" href={b.url} target="_blank" rel="noreferrer">
              <img src={b.icon} width="14" height="14" alt="" />
              {b.name}<span className="sr-only"> (opens in a new tab)</span>
            </a>
          ))}
        </div>
        <button type="button" className="text-button posting-paste" onClick={onPaste}>Paste a job description instead</button>
      </div>
    )
  }

  const facts = postingFacts(posting, new Date())
  return (
    <div className="posting-card">
      <div className="posting-kicker">This posting</div>
      <PostingMain job={posting} />
      {facts.length > 0 && <ul className="posting-facts">{facts.map((line) => <li key={line}>{line}</li>)}</ul>}
      <div className="posting-foot">
        <span>Read from this tab</span>
        <button type="button" className="text-button" onClick={onPaste}>Wrong job? Paste it</button>
      </div>
    </div>
  )
}
