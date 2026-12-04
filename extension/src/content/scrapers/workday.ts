import type { JobData } from './types.ts'

export function scrapeWorkday(): JobData {
  const title = document.querySelector<HTMLElement>(
    '[data-automation-id="jobPostingHeader"]',
  )?.innerText?.trim()

  const description = document.querySelector<HTMLElement>(
    '[data-automation-id="jobPostingDescription"]',
  )?.innerText?.trim()

  const subdomain = window.location.hostname.split('.')[0] ?? ''
  const company = subdomain
    ? subdomain.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    : 'Unknown Company'

  if (!title || !description) {
    throw new Error(
      'Could not find job details on this Workday page. The page may still be loading — try again in a moment.',
    )
  }

  const about = sidebarText().slice(0, 3000)
  return { title, company, description, url: window.location.href, ...(about ? { about } : {}) }
}

// Most tenants put the employer's own blurb in the posting's sidebar (#477).
// Only its text blocks: the "Read More" buttons sit beside them.
function sidebarText(): string {
  return Array.from(document.querySelectorAll<HTMLElement>('[data-automation-id="jobSidebar"] [data-automation-id="richText"]'))
    .map((el) => el.innerText?.trim())
    .filter(Boolean)
    .join('\n\n')
}
