import { sameJob, skillKey, type Change, type Loaded } from '../../lib/experience'

export type FakeExperience = ReturnType<typeof fakeExperience>

export function fakeExperience({ answers = [], asked = [], jobs = [], unread = 0 }: Partial<Loaded> = {}) {
  let saves = 0
  let failNext = false
  const is = (skill: string) => (other: string) => skillKey(other) === skillKey(skill)

  function apply(c: Change) {
    if (c.type === 'asked') {
      asked = [...c.skills, ...asked]
      return
    }
    const old = answers.find((a) => is(c.skill)(a.skill))
    const others = answers.filter((a) => a !== old)
    if (c.type === 'answer') {
      const kept = c.have ? (old?.jobs ?? []).filter((j) => !c.job || !sameJob(j, c.job)) : []
      answers = [...others, { skill: old?.skill ?? c.skill, have: c.have, jobs: c.have && c.job ? [...kept, c.job] : kept }]
      asked = asked.filter((s) => !is(c.skill)(s))
    } else if (c.type === 'removeJob') {
      const left = (old?.jobs ?? []).filter((j) => !sameJob(j, c))
      answers = old && left.length ? [...others, { ...old, jobs: left }] : others
    } else {
      answers = others
      if (old && !old.have) asked = [old.skill, ...asked]
    }
  }

  return {
    saves: () => saves,
    failNextSave() {
      failNext = true
    },
    reply(method: string, body: string): { status: number; body: object } {
      if (method === 'GET') return { status: 200, body: { answers, asked, jobs, unread } }
      saves++
      if (failNext) {
        failNext = false
        return { status: 500, body: { error: 'Could not save' } }
      }
      apply(JSON.parse(body))
      return { status: 200, body: { answers, asked } }
    },
  }
}
