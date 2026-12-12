import type { JobData } from './types.ts'
import { scrapeGeneric } from './generic.ts'
import { fromTabTitle } from './tabtitle.ts'

// The posting sits between the <h1> and the first Apply button; the class
// names are generated, so neither is found by class (#365).
export function scrapeRippling(): JobData {
  const h1 = document.querySelector<HTMLElement>('h1')
  const apply = document.querySelector('[data-testid="Apply now"]')
  const title = h1?.innerText.trim()
  const description = h1 && apply ? textBetween(h1, apply) : undefined
  const company = nextDataCompany()
  if (!title || !description || description.length < 200) {
    const job = scrapeGeneric()
    return { ...job, company: company ?? job.company }
  }
  return { title, company: company ?? fromTabTitle().company, description, url: window.location.href }
}

function textBetween(start: Element, end: Element): string | undefined {
  for (let el: Element | null = end; el && !el.contains(start); el = el.parentElement) {
    const parts: string[] = []
    for (let s = el.previousElementSibling; s && !s.contains(start); s = s.previousElementSibling) {
      parts.unshift((s as HTMLElement).innerText?.trim() ?? '')
    }
    if (parts.length) return parts.join('\n\n').replace(/\n{3,}/g, '\n\n').trim()
  }
}

// The page names the employer only in its Next.js data. A posting opened from
// the board's listing keeps the listing's data, which names it on the board.
// The snapshot sent to the scrape function keeps just this name (#365).
function nextDataCompany(): string | undefined {
  try {
    const { jobPost, jobBoard } = JSON.parse(document.getElementById('__NEXT_DATA__')?.textContent ?? '').props.pageProps.apiData
    const name: unknown = jobPost?.companyName ?? jobBoard?.companyName
    return typeof name === 'string' && name.trim() ? name.trim() : undefined
  } catch {
    return undefined
  }
}
