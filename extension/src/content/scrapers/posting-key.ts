// Any parameter not listed may be the job's ID (#649).
const TRACKING = /^(utm_\w+|gclid|gclsrc|dclid|gbraid|wbraid|fbclid|msclkid|ttclid|twclid|li_fat_id|igshid|mc_cid|mc_eid|_ga|_gl|_hsenc|_hsmi|gh_src|lever-(origin|source)(\[\])?)$/i
// Workday's longer forms (/job/…/apply/autofillWithResume) and Recruitee's (/o/…/c/new) end in more than /apply (#649).
const FORM_PATH = /\/(apply|application|(?<=\/(job|details)\/.+\/)apply\/[a-z]+|(?<=\/o\/[^/]+\/)c\/new)\/?$/i
export const isFormPage = (address: string) => FORM_PATH.test(address.replace(/[?#].*$/, ''))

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

  const path = url.pathname.replace(FORM_PATH, '').replace(/\/$/, '')
  // Workday adds a language, and shows a job from a search at /details/. The last part holds the requisition number (#649).
  const workday = url.hostname.endsWith('.myworkdayjobs.com') &&
    /^(?:\/[a-z]{2}-[a-z]{2})?(\/[^/]+)\/(?:job|details)\/(?:[^/]+\/)?([^/]+_[^/]*\d[^/]*)$/i.exec(path)
  if (workday) return `workday:${url.host}${workday[1]}/${workday[2]}`

  for (const name of [...query.keys()]) {
    if (TRACKING.test(name) || (name === 'source' && /\.(myworkdayjobs|recruitee)\.com$/.test(url.hostname))) query.delete(name)
  }
  // Some career sites name the job in the hash (#/jobs/123, #office-manager), so only a form's anchor goes (#649).
  const hash = /^#(app|apply|application([-_]form)?)$/i.test(url.hash) ? '' : url.hash
  return `${url.host}${path}${query.size ? `?${query}` : ''}${hash}`
}
