// Lives in this folder because scripts/sync-scrapers.mjs copies the folder verbatim
// to the scrape Edge Function (https://github.com/TheLinc/cover-me/commit/d6c938aa).
export interface JobData {
  title: string
  company: string
  description: string
  url: string
  // The employer's own profile from the page, for the letter's reason to want the job (#453).
  about?: string
  postedAt?: string
  posted?: string
  validThrough?: string
  salary?: Salary
  pay?: string
  workplace?: 'remote' | 'hybrid' | 'onsite'
  applicants?: string
}

export interface Salary { min?: number; max?: number; currency?: string; unit?: string }
