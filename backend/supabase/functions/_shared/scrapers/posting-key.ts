// Ad and email tags, then Greenhouse's and Lever's source tags. Any other parameter may be the job's ID (#649).
const TRACKING = /^(utm_\w+|gclid|gclsrc|dclid|gbraid|wbraid|fbclid|msclkid|ttclid|twclid|li_fat_id|igshid|mc_cid|mc_eid|_ga|_gl|_hsenc|_hsmi|gh_src|lever-(origin|source)(\[\])?)$/i
export const FORM_PATH = /\/(apply|application)\/?$/

// One posting has several addresses: a board's search page and the job's own, the posting and its form (#649).
export function postingKey(address: string): string {
  if (!URL.canParse(address)) return address
  const url = new URL(address)
  const query = url.searchParams

  const linkedin = /(^|\.)linkedin\.com$/.test(url.hostname) &&
    (/^\/jobs\/view\/(?:[^/]*-)?(\d+)(?:\/|$)/.exec(url.pathname)?.[1] ?? query.get('currentJobId'))
  if (linkedin && /^\d+$/.test(linkedin)) return `linkedin:${linkedin}`
  const indeed = /(^|\.)indeed\.com$/.test(url.hostname) &&
    ((url.pathname.endsWith('/viewjob') && query.get('jk')) || query.get('vjk') || query.get('jk'))
  if (indeed && /^\w+$/.test(indeed)) return `indeed:${indeed}`

  for (const name of [...query.keys()]) {
    if (TRACKING.test(name) || (name === 'source' && url.hostname.endsWith('.myworkdayjobs.com'))) query.delete(name)
  }
  const path = url.pathname.replace(FORM_PATH, '').replace(/\/$/, '')
  // Some career sites route in the hash (#/jobs/123), so one that could name a job stays (#649).
  const hash = /[\d/=]/.test(url.hash) ? url.hash : ''
  return `${url.host}${path}${query.size ? `?${query}` : ''}${hash}`
}
