// Stripped here, so the signed-in user's details and tokens never leave the
// browser: data blobs in scripts and long attributes, CSRF tokens in hidden
// inputs, <meta> and link queries, an application's answers in rich-text
// boxes, and LinkedIn's messaging previews. Schema.org microdata <meta> is the
// posting's own, so it stays (#3, #29, #232).
export const STRIP_SELECTOR =
  'script:not([type="application/ld+json"]), code[id^="bpr-guid"], style, link, meta:not([itemprop]), noscript, template, input, textarea, select, ' +
  '[contenteditable]:not([contenteditable="false"]), ' +
  'svg, img, picture, video, audio, canvas, iframe, object, embed, ' +
  '[id^="msg-overlay"], [class*="msg-overlay"], [data-test-msg-overlay], aside[aria-label*="messaging" i]'
const MAX_ATTRIBUTE_CHARS = 300
const LONG_ATTRIBUTES_KEPT = new Set(['class', 'style'])

export const MAX_SNAPSHOT_CHARS = 3_000_000

type HtmlSerializable = { getHTML(options: { shadowRoots: ShadowRoot[] }): string }
type HtmlParsing = { parseHTMLUnsafe(html: string): Document }

function openShadowRoots(root: Document | ShadowRoot, acc: ShadowRoot[] = []): ShadowRoot[] {
  for (const el of Array.from(root.querySelectorAll('*'))) {
    if (el.shadowRoot) {
      acc.push(el.shadowRoot)
      openShadowRoots(el.shadowRoot, acc)
    }
  }
  return acc
}

export interface PageSnapshot { url: string; html: string }

// Rippling names the employer only in its Next.js page data, which is
// stripped with the other scripts, so only that name is kept. This file is
// compiled on its own for the fixtures, so it can't import the scraper's
// reader (#365).
function ripplingCompany(): string | undefined {
  if (location.hostname !== 'ats.rippling.com') return
  try {
    const name: unknown = JSON.parse(document.getElementById('__NEXT_DATA__')?.textContent ?? '').props.pageProps.apiData.jobPost.companyName
    return typeof name === 'string' && name.trim() ? name.trim().slice(0, 200) : undefined
  } catch {
    return undefined
  }
}

// Null before Chrome 125, which lacks getHTML and parseHTMLUnsafe (#3)
export function snapshotPage(): PageSnapshot | null {
  const root = document.documentElement as unknown as Partial<HtmlSerializable>
  const parser = Document as unknown as Partial<HtmlParsing>
  if (typeof root.getHTML !== 'function' || typeof parser.parseHTMLUnsafe !== 'function') return null

  // Stripped in an inert copy: parsing attaches the declarative shadow roots
  // again, and nothing in it runs or loads (#3)
  const copy = parser.parseHTMLUnsafe(root.getHTML({ shadowRoots: openShadowRoots(document) }))
  const roots = [copy, ...openShadowRoots(copy)]
  for (const r of roots) {
    r.querySelectorAll(STRIP_SELECTOR).forEach((el) => el.remove())
    for (const el of Array.from(r.querySelectorAll('*'))) {
      for (const { name, value } of Array.from(el.attributes)) {
        if (name === 'href') el.setAttribute('href', value.replace(/[?#].*$/s, ''))
        else if (value.length > MAX_ATTRIBUTE_CHARS && !LONG_ATTRIBUTES_KEPT.has(name)) el.removeAttribute(name)
      }
    }
  }
  const company = ripplingCompany()
  if (company) {
    const data = copy.createElement('script')
    data.id = '__NEXT_DATA__'
    data.type = 'application/json'
    data.textContent = JSON.stringify({ props: { pageProps: { apiData: { jobPost: { companyName: company } } } } })
    copy.body.append(data)
  }
  // getHTML is the inner HTML; linkedom needs the <html> wrapper to find
  // <head> and its <title> (#3)
  const inner = (copy.documentElement as unknown as HtmlSerializable).getHTML({ shadowRoots: roots.slice(1) as ShadowRoot[] })
  const html = `<!doctype html>\n<html>${inner}</html>`
  return html.length <= MAX_SNAPSHOT_CHARS ? { url: location.href, html } : null
}
