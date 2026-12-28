// Any parameter not listed may be the job's ID (#649).
const TRACKING = /^(utm_\w+|gclid|gclsrc|dclid|gbraid|wbraid|fbclid|msclkid|ttclid|twclid|li_fat_id|igshid|mc_cid|mc_eid|_ga|_gl|_hsenc|_hsmi|gh_src|lever-(origin|source)(\[\])?)$/i
// Recruitee's form is /o/…/c/new, on its own site or the employer's (#649).
const FORM_PATH = /\/(apply|application|(?<=\/o\/[^/]+\/)c\/new)\/?$/i

// Workday adds a language, shows a job from a search at /details/, and has forms like /apply/autofillWithResume.
// The posting's own part ends in its requisition number, so one without a number is left to the general rule (#649).
function workdayJob(page: string) {
  const [, host, site, posting, form] =
    /^https?:\/\/([^/]+\.myworkdayjobs\.com)\/(?:[a-z]{2}-[a-z]{2}\/)?([^/]+)\/(?:job|details)\/(?:[^/]+\/)??([^/]+)(\/apply(?:\/[a-z]+)?)?\/?$/i.exec(page) ?? []
  return posting && /_[^_]*\d[^_]*$/.test(posting) ? { key: `workday:${host}/${site}/${posting}`, form: !!form } : null
}

export function isFormPage(address: string): boolean {
  const page = address.replace(/[?#].*$/, '')
  return FORM_PATH.test(page) || !!workdayJob(page)?.form
}

// One posting has several addresses: a board's search page and the job's own, the posting and its form (#649).
export function postingKey(address: string): string {
  if (!URL.canParse(address)) return address
  const url = new URL(address)
  const query = new URLSearchParams(url.search)

  const linkedin = /(^|\.)linkedin\.com$/.test(url.hostname) &&
    (/^\/jobs\/view\/(?:[^/]*-)?(\d+)(?:\/|$)/.exec(url.pathname)?.[1] ?? query.get('currentJobId'))
  if (linkedin && /^\d+$/.test(linkedin)) return `linkedin:${linkedin}`
  const indeed = /(^|\.)indeed\.com$/.test(url.hostname) &&
    ((url.pathname.endsWith('/viewjob') && query.get('jk')) || query.get('vjk') || query.get('jk'))
  if (indeed && /^\w+$/.test(indeed)) return `indeed:${indeed}`

  const workday = workdayJob(url.origin + url.pathname)
  if (workday) return workday.key

  for (const name of [...query.keys()]) {
    if (TRACKING.test(name) || (name === 'source' && /\.(myworkdayjobs|recruitee)\.com$/.test(url.hostname))) query.delete(name)
  }
  const path = url.pathname.replace(FORM_PATH, '').replace(/\/$/, '')
  // Some career sites name the job in the hash (#/jobs/123, #office-manager), so only a form's anchor goes (#649).
  const hash = /^#(app|apply|application([-_]form)?)$/i.test(url.hash) ? '' : url.hash
  return `${url.host}${path}${query.size ? `?${query}` : ''}${hash}`
}
