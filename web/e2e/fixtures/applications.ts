import type { ApplicationSummary } from '../../lib/applications'

export type FakeApplications = ReturnType<typeof fakeApplications>

export function fakeApplications(seed: ApplicationSummary[] = []) {
  let jobs = seed
  const postings = new Map<string, string>()
  const reply = (body: object, status = 200) => ({ status, body })

  return {
    reply(method: string, params: URLSearchParams, body: string) {
      const id = params.get('id')
      if (method === 'POST' && params.has('add')) {
        const { title, company, url, appliedAt, stage, description } = JSON.parse(body)
        const existing = jobs.find((j) => url && j.url === url)
        if (existing) return reply({ error: 'Already in your list', existing: { title: existing.title, company: existing.company } }, 409)
        const job = { id: `job-${jobs.length + 1}`, title, company, url, createdAt: appliedAt ?? new Date().toISOString(), stage, stageChangedAt: null, coverLetters: [], tailoredResumes: [], ...(description && { postingSavedAt: new Date().toISOString() }) }
        postings.set(job.id, description)
        jobs = [job, ...jobs]
        return reply({ ok: true })
      }
      if (method === 'PATCH' && 'title' in JSON.parse(body)) {
        const { title, company, url, appliedAt, description } = JSON.parse(body)
        const job = jobs.find((j) => j.id === id)
        if (!job) return reply({ error: 'Not found' }, 404)
        const existing = jobs.find((j) => j.id !== id && url && j.url === url)
        if (existing) return reply({ error: 'Already in your list', existing: { title: existing.title, company: existing.company } }, 409)
        if (description) postings.set(job.id, description)
        const change = { title, company, url: url ?? '', createdAt: appliedAt ?? new Date().toISOString(), postingSavedAt: description ? new Date().toISOString() : job.postingSavedAt }
        jobs = jobs.map((j) => (j.id === id ? { ...j, ...change } : j))
        return reply(change)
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
      return reply({ applications: jobs.filter((j) => `${j.company} ${j.title}`.toLowerCase().includes(words)), hasMore: false })
    },
  }
}
