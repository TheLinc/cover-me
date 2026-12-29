import { sameJob, skillKey, type Change, type Loaded } from '../../lib/experience'

export type FakeExperience = ReturnType<typeof fakeExperience>

export function fakeExperience({ answers = [], asked = [], jobs = [], resumes = [] }: Partial<Loaded> = {}) {
  let saves = 0
  let failNext: { status: number; body: object } | null = null
  const is = (skill: string) => (other: string) => skillKey(other) === skillKey(skill)

  function apply(c: Change) {
    if (c.type === 'asked') {
      asked = [...c.skills, ...asked]
      return
    }
    const old = answers.find((a) => is(c.skill)(a.skill))
    const others = answers.filter((a) => a !== old)
    if (c.type === 'answer') {
      const put = c.jobs ?? []
      const kept = c.have ? (old?.jobs ?? []).filter((j) => ![...put, ...(c.drop ?? [])].some((p) => sameJob(j, p))) : []
      answers = [...others, { skill: old?.skill ?? c.skill, have: c.have, jobs: [...kept, ...put.map((p) => ({ ...p, did: p.did ?? (old?.jobs.find((j) => sameJob(j, p) && !c.drop?.some((d) => sameJob(d, p)))?.did ?? '') }))] }]
      asked = asked.filter((s) => !is(c.skill)(s))
    } else if (c.type === 'removeJob') {
      const left = (old?.jobs ?? []).filter((j) => !sameJob(j, c))
      answers = old && left.length ? [...others, { ...old, jobs: left }] : others
    } else if (old?.have === c.have && !old.jobs.length) {
      answers = others
      if (!old.have) asked = [old.skill, ...asked]
    }
  }

  return {
    saves: () => saves,
    failNextSave(status = 500, body: object = { error: 'Could not save' }) {
      failNext = { status, body }
    },
    reply(method: string, body: string): { status: number; body: object } {
      if (method === 'GET') return { status: 200, body: { answers, asked, jobs, resumes } }
      saves++
      if (failNext) {
        const failed = failNext
        failNext = null
        return failed
      }
      apply(JSON.parse(body))
      return { status: 200, body: { answers, asked } }
    },
  }
}
