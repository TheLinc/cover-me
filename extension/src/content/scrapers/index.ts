import type { JobData } from './types.ts'
import { scrapeAppOne } from './appone.ts'
import { scrapeBambooHR } from './bamboohr.ts'
import { scrapeGeneric } from './generic.ts'
import { scrapeIndeed } from './indeed.ts'
import { jsonLdFacts } from './jsonld.ts'
import { scrapeLever } from './lever.ts'
import { scrapeLinkedIn } from './linkedin.ts'
import { scrapeRippling } from './rippling.ts'
import { scrapeTerminal } from './terminal.ts'
import { scrapeWorkday } from './workday.ts'

// A failure on one of these hosts is a bug the user can report; anywhere else,
// they can ask for the site (#130). Greenhouse, Ashby, Workable and Loxo (#192)
// are read by the generic scraper.
export const SUPPORTED_SITES = {
  linkedin: 'linkedin.com',
  indeed: 'indeed.com',
  greenhouse: 'greenhouse.io',
  lever: 'lever.co',
  workday: 'myworkdayjobs.com',
  ashby: 'ashbyhq.com',
  bamboohr: 'bamboohr.com',
  terminal: 'terminal.io',
  workable: 'workable.com',
  rippling: 'ats.rippling.com',
  loxo: 'loxo.co',
  appone: 'apply.appone.com',
} as const

const SCRAPERS = {
  linkedin: scrapeLinkedIn,
  indeed: scrapeIndeed,
  lever: scrapeLever,
  workday: scrapeWorkday,
  bamboohr: scrapeBambooHR,
  terminal: scrapeTerminal,
  rippling: scrapeRippling,
  appone: scrapeAppOne,
  generic: scrapeGeneric,
}
export type ScraperName = keyof typeof SCRAPERS
export const SCRAPER_NAMES = Object.keys(SCRAPERS) as ScraperName[]

// A suffix match takes in subdomains like acme.app.loxo.co, never notlinkedin.com (#130, #192)
const onHost = (hostname: string, host: string) => hostname === host || hostname.endsWith('.' + host)

export function isSupportedHost(hostname: string): boolean {
  return Object.values(SUPPORTED_SITES).some((host) => onHost(hostname, host))
}

export function scraperFor(hostname: string): ScraperName {
  return SCRAPER_NAMES.find((name) => name !== 'generic' && onHost(hostname, SUPPORTED_SITES[name])) ?? 'generic'
}

export function scrapeJobPage(): JobData {
  const name = scraperFor(window.location.hostname)
  const job = SCRAPERS[name]()
  // LinkedIn merges its own: its signed-in page has no JSON-LD and the crafted pages in the
  // read-cost tests sit at the cap, so one more page scan fails them (#541).
  return name === 'linkedin' ? job : { ...jsonLdFacts(job.title), ...job }
}
