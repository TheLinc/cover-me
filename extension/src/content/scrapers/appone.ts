import type { JobData } from './types.ts'
import { scrapeGeneric } from './generic.ts'
import { htmlToText } from './jsonld.ts'
import { fromTabTitle } from './tabtitle.ts'

// No JSON-LD or <h1>, and og:site_name reads "Paychex Client Site" on every
// employer's posting, so the parts are read by their test hooks (#494).
const hook = (id: string) => document.querySelector<HTMLElement>(`[data-payxautoid="simple.app.${id}"]`)
const line = (id: string) => hook(id)?.innerText.trim() || undefined
// One text node shown with white-space: pre-line, holding text AppOne stored
// HTML-escaped, so the page itself shows "&amp;" (#494)
const block = (id: string) => htmlToText(hook(id)?.textContent ?? '') || undefined

export function scrapeAppOne(): JobData {
  const title = line('jobpost.jobtitle.content') ?? line('header.jobtitle.content')
  const company = line('header.company.content')
  const description = block('jobpost.jobdescription.content')
  const about = block('jobpost.aboutus.content')
  if (!title || !description) return scrapeGeneric()
  return { title, company: company ?? fromTabTitle().company, description, url: window.location.href, ...(about ? { about } : {}) }
}
