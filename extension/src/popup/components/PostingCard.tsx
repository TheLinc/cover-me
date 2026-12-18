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

function payRange({ min, max, currency, unit }: NonNullable<JobData['salary']>): string {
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
    if (upTo) return `${n} to ${upTo} years asked`
    if (floor || plus) return `${n}+ years asked`
    return `${n} ${n === '1' ? 'year' : 'years'} asked`
  }
  return undefined
}

const ICONS = {
  years: <><path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /><rect x="2" y="6" width="20" height="14" rx="2" /></>,
  remote: <><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="3" /></>,
  office: <><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><path d="M9 22V12h6v10" /></>,
  posted: <><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></>,
  closes: <><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>,
  applicants: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
}

export interface PostingFact { icon: keyof typeof ICONS; text: string; passed?: boolean }

export function postingFacts(job: JobData, now: Date): { pay?: string; facts: PostingFact[] } {
  const closes = job.validThrough && closing(job.validThrough, now)
  const facts = [
    { icon: 'years', text: experience(job.description) },
    { icon: job.workplace === 'remote' ? 'remote' : 'office', text: job.workplace && WORKPLACE[job.workplace] },
    { icon: 'posted', text: job.posted ?? (job.postedAt && age(job.postedAt, now)) },
    { icon: 'closes', text: closes, passed: closes?.startsWith('Closing date passed') },
    { icon: 'applicants', text: job.applicants?.replace(/^be among the first (\d[\d,]*) applicants$/i, 'Fewer than $1 applicants').replace(/ people clicked apply$/i, ' clicked apply') },
  ].filter((fact): fact is PostingFact => !!fact.text)
  const pay = (job.salary ? payRange(job.salary) : job.pay) || (facts.length && !MENTIONS_PAY.test(job.description) ? 'Pay not listed' : undefined)
  return { pay, facts }
}

// "Pay not listed" must never contradict pay written in the description in any form (#541).
const MENTIONS_PAY = /[$£€¥₹]|\b(?:usd|eur|gbp|cad|aud|salary|compensation|wages?|hourly|per (?:hour|year|annum|month)|an hour|a year|annually)\b/i

export function ResultJob({ job }: { job: JobData }) {
  const company = job.company === 'Unknown Company' ? '' : job.company
  return (
    <div className="tailor-result-job">
      {(job.logo || company) && <CompanyLogo logo={job.logo} name={company} className="result-logo" />}
      <div className="tailor-result-text">
        <div className="tailor-result-role">{job.title}</div>
        {company && <div className="tailor-result-company">{company}</div>}
      </div>
    </div>
  )
}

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
        <div className="posting-facts" aria-hidden="true">
          <p className="posting-pay"><span className="posting-bar short" /></p>
          <ul><li><span className="posting-bar" /></li></ul>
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

  const { pay, facts } = postingFacts(posting, new Date())
  return (
    <div className="posting-card">
      <div className="posting-kicker">This posting</div>
      <PostingMain job={posting} />
      {(pay || facts.length > 0) && (
        <div className="posting-facts">
          {pay && <p className={pay === 'Pay not listed' ? 'posting-pay posting-pay-none' : 'posting-pay'}>{pay}</p>}
          {facts.length > 0 && (
            <ul>
              {facts.map((fact) => (
                <li key={fact.icon} className={fact.passed ? 'posting-fact-passed' : undefined}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[fact.icon]}</svg>
                  {fact.text}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <div className="posting-foot">
        <span>Read from this tab</span>
        <button type="button" className="text-button" onClick={onPaste}>Wrong job? Paste it</button>
      </div>
    </div>
  )
}
