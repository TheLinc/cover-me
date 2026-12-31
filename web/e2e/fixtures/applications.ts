import type { ApplicationSummary } from '../../lib/applications'

export type FakeApplications = ReturnType<typeof fakeApplications>

export function fakeApplications({ limit = 500 } = {}) {
  let jobs: ApplicationSummary[] = []
  let imported = 0
  let failsNext = false
  const postings = new Map<string, string>()
  const reply = (body: object, status = 200) => ({ status, body })

  return {
    reply(method: string, params: URLSearchParams, body: string) {
      const id = params.get('id')
      if (method === 'POST' && params.has('import')) {
        if (failsNext) {
          failsNext = false
          return reply({ error: 'Failed to import the jobs' }, 500)
        }
        type Sent = { title: string; company: string; url: string; appliedAt?: string; stage: ApplicationSummary['stage'] }
        const same = (a: Sent | ApplicationSummary, b: Sent) => (b.url ? a.url === b.url : !a.url && a.title === b.title && a.company === b.company)
        const results = (JSON.parse(body).jobs as Sent[]).map((sent, i, all) => {
          if (all.slice(0, i).some((earlier) => same(earlier, sent))) return 'repeat'
          if (jobs.some((j) => same(j, sent))) return 'existing'
          if (imported === limit) return 'limit'
          imported++
          const { appliedAt, ...job } = sent
          jobs = [...jobs, { ...job, id: JSON.stringify([sent.title, sent.company, sent.url]).replace(/\W+/g, '-'), createdAt: appliedAt ?? new Date(Date.now() - i).toISOString(), stageChangedAt: null, coverLetters: [], tailoredResumes: [] }]
          return 'added'
        })
        return reply({ results })
      }
      if (method === 'POST' && params.has('add')) {
        const { title, company, url, appliedAt, stage, description } = JSON.parse(body)
        const existing = jobs.find((j) => url && j.url === url)
        if (existing) return reply({ error: 'Already in your list', existing: { title: existing.title, company: existing.company } }, 409)
        const job = { id: `job-${jobs.length + 1}`, title, company, url, createdAt: appliedAt ?? new Date().toISOString(), stage, stageChangedAt: null, coverLetters: [], tailoredResumes: [], ...(description && { postingSavedAt: new Date().toISOString() }) }
        postings.set(job.id, description)
        jobs = [job, ...jobs]
        return reply({ ok: true })
      }
      if (method === 'PATCH') {
        const change = { stage: JSON.parse(body).stage, stageChangedAt: new Date().toISOString() }
        jobs = jobs.map((j) => (j.id === id ? { ...j, ...change } : j))
        return reply(change)
      }
      if (method === 'DELETE') {
        jobs = jobs.filter((j) => j.id !== id)
        return reply({ success: true })
      }
      if (params.has('posting')) return reply({ posting: postings.get(params.get('posting')!) })
      const words = (params.get('q') ?? '').toLowerCase()
      const before = params.get('before')
      const found = jobs
        .filter((j) => `${j.company} ${j.title}`.toLowerCase().includes(words) && (!before || j.createdAt < before))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      const size = Number(params.get('limit') ?? 200)
      return reply({ applications: found.slice(0, size), hasMore: found.length > size })
    },
    nextDay() {
      imported = 0
    },
    failNextImport() {
      failsNext = true
    },
  }
}
