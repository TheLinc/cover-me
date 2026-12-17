// Lives in this folder because scripts/sync-scrapers.mjs copies the folder verbatim
// to the scrape Edge Function (https://github.com/TheLinc/cover-me/commit/d6c938aa).
export interface JobData {
  title: string
  company: string
  description: string
  url: string
  // The employer's own profile from the page, for the letter's reason to want the job (#453).
  about?: string
  // What the page states for the posting card, read with no model call (#541).
  postedAt?: string
  // The page's own words, like "Reposted 1 week ago", where it gives no date (#541).
  posted?: string
  validThrough?: string
  salary?: Salary
  workplace?: 'remote' | 'hybrid' | 'onsite'
  applicants?: string
}

export interface Salary { min?: number; max?: number; currency?: string; unit?: string }
