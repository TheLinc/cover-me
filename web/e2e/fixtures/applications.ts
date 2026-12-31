import type { ApplicationSummary } from '../../lib/applications'

export type FakeApplications = ReturnType<typeof fakeApplications>

export function fakeApplications(jobs: ApplicationSummary[] = []) {
  const postings = new Map<string, string>()
  const reply = (body: object, status = 200) => ({ status, body })

  return {
    reply(method: string, params: URLSearchParams, body: string) {
      const id = params.get('id')
      if (method === 'POST' && params.has('add')) {
        const { title, company, url, appliedAt, stage, description } = JSON.parse(body)
        const existing = jobs.find((j) => url && j.url === url)
        if (existing) return reply({ error: 'Already in your list', existing: { title: existing.title, company: existing.company } }, 409)
        const job = { id: `job-${jobs.length + 1}`, title, company, url, createdAt: appliedAt ?? new Date().toISOString(), appliedAt: appliedAt ?? new Date().toISOString(), closedReason: null, stage, stageChangedAt: null, coverLetters: [], tailoredResumes: [], ...(description && { postingSavedAt: new Date().toISOString() }) }
        postings.set(job.id, description)
        jobs = [job, ...jobs]
        return reply({ ok: true })
      }
      if (method === 'PATCH') {
        const { stage, closedReason = null } = JSON.parse(body)
        const change = { stage, closedReason, stageChangedAt: new Date().toISOString() }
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
