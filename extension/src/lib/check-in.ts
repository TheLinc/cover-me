import type { JobData } from '../types'
import { checkInWithAccount } from './auth'
import { groupLocalHistory, jobKey, madeForPosting, ownedBy, type JobGroup } from './history'
import { getHistory, getMode, getSession, getTailoredHistory, withLock } from './storage'

const DAY = 24 * 60 * 60 * 1000
const REPLY_WAIT = 7 * DAY
// Nobody has applied yet with a letter that was just written and not copied or downloaded (#540).
const JUST_MADE = 5 * 60 * 1000

export type CheckInJob = Pick<JobData, 'title' | 'company' | 'url'>
export type SentAnswer = 'applied' | 'not_yet' | 'interview' | 'rejected' | 'no_reply_yet' | 'no_reply'
export type Answer = SentAnswer | 'stop'

interface CheckIn {
  job: CheckInJob
  account?: string
  appliedAt?: string
  askAt: number
  askedOnce?: boolean
  done?: boolean
}

export interface Made { what: 'Letter made' | 'Resume made'; at: string }
export type Question = { job: CheckInJob; account?: string; logo?: string; made?: Made } & ({ kind: 'applied' } | { kind: 'reply'; appliedAt: string; last: boolean })

// Two accounts can use one browser, and each has its own answers (#540).
const idOf = (job: CheckInJob, account?: string) => `${account ?? ''}|${jobKey(job)}`

async function getCheckIns(): Promise<Record<string, CheckIn>> {
  const { checkIns } = await chrome.storage.local.get('checkIns')
  return (checkIns as Record<string, CheckIn>) ?? {}
}

const change = (update: (all: Record<string, CheckIn>) => Record<string, CheckIn>) =>
  withLock('checkIns', async () => chrome.storage.local.set({ checkIns: update(await getCheckIns()) }))

const save = (c: CheckIn) => change((all) => ({ ...all, [idOf(c.job, c.account)]: c }))

const forget = (matches: (id: string, c: CheckIn) => boolean) =>
  change((all) => Object.fromEntries(Object.entries(all).filter(([id, c]) => !matches(id, c))))

export const forgetCheckIns = (key: string) => forget((_, c) => jobKey(c.job) === key)

async function jobsMade(page: CheckInJob | null) {
  const [letters, tailored, mode, session] = await Promise.all([getHistory(), getTailoredHistory(), getMode(), getSession()])
  const account = mode === 'hosted' ? session?.user?.id : undefined
  if (mode === 'hosted' && !account) return null
  const mine = ownedBy(account)
  const groups = groupLocalHistory(letters.filter(mine), tailored.filter(mine))
  return { mode, account, groups, made: page && (groups.find((g) => jobKey(g) === jobKey(page)) ?? madeForPosting(groups, page)) }
}

const jobOf = ({ title, company, url }: CheckInJob): CheckInJob => ({ title, company, url })

function shownWith(g?: JobGroup): Pick<Question, 'logo' | 'made'> {
  if (!g) return {}
  const letter = g.coverLetters[0]
  return { logo: g.logo, made: letter ? { what: 'Letter made', at: letter.createdAt } : { what: 'Resume made', at: g.latestAt } }
}

export async function askApplied(page: CheckInJob): Promise<Question | null> {
  const found = await jobsMade(page)
  if (!found?.made) return null
  const { made, account } = found
  const before = (await getCheckIns())[idOf(made, account)]
  if (before?.appliedAt || before?.done) return null
  await save({ job: jobOf(made), account, askAt: Date.now() })
  const question = await nextQuestion(page)
  return question?.kind === 'applied' ? question : null
}

export async function nextQuestion(page: CheckInJob | null): Promise<Question | null> {
  const found = await jobsMade(page)
  if (!found) return null
  const { mode, account, groups, made } = found
  const now = Date.now()
  const all = await getCheckIns()
  const onPage = made && all[idOf(made, account)]
  const askHere = made && (!onPage || (!onPage.appliedAt && !onPage.done && onPage.askAt <= now))
  const madeAt = made ? Date.parse(made.latestAt) : 0
  const copied = askHere && !!onPage && onPage.askAt >= madeAt
  if (made && !copied && now - madeAt < JUST_MADE) return null

  const due = Object.values(all).find((c) => c.account === account && c.appliedAt && !c.done && c.askAt <= now)
  const ask = askHere ? { job: jobOf(made), account, askAt: now } : due
  if (!ask) return null

  if (mode === 'hosted') {
    const standing = await checkInWithAccount(ask.job).catch(() => undefined)
    if (standing === undefined) return null
    if (standing === null) {
      await forget((id) => id === idOf(ask.job, account))
      return null
    }
    if (standing.stage !== 'applied') {
      await save({ ...ask, done: true })
      return nextQuestion(page)
    }
    if (!ask.appliedAt && standing.appliedAt) {
      ask.appliedAt = standing.appliedAt
      ask.askAt = Date.parse(standing.appliedAt) + REPLY_WAIT
      await save(ask)
      if (ask.askAt > now) return null
    }
  }
  const { job, appliedAt } = ask
  const shown = { job, account, ...shownWith(groups.find((g) => jobKey(g) === jobKey(job))) }
  return appliedAt ? { ...shown, kind: 'reply', appliedAt, last: !!ask.askedOnce } : { ...shown, kind: 'applied' }
}

const recordOf = (q: Question) => ({ job: q.job, account: q.account, ...(q.kind === 'reply' && { appliedAt: q.appliedAt }) })

export async function answerQuestion(q: Question, answer: Answer): Promise<boolean> {
  if (answer !== 'stop' && q.account && !(await checkInWithAccount(q.job, answer))?.saved) {
    // An earlier try or another computer may have saved the date; reading it back starts the week from there (#540).
    if (answer === 'applied') await nextQuestion(q.job)
    return false
  }
  const now = Date.now()
  const asked = recordOf(q)
  if (answer === 'applied') await save({ ...asked, appliedAt: new Date(now).toISOString(), askAt: now + REPLY_WAIT })
  else if (answer === 'not_yet') await save({ ...asked, askAt: now + DAY })
  else if (answer === 'no_reply_yet') await save({ ...asked, askAt: now + REPLY_WAIT, askedOnce: true })
  else await save({ ...asked, askAt: now, done: true })
  return true
}

export async function undoAnswer(q: Question, answer: SentAnswer): Promise<boolean> {
  if (q.account && answer !== 'no_reply_yet' && !(await checkInWithAccount(q.job, answer, true))?.saved) return false
  await save({ ...recordOf(q), askAt: Date.now(), askedOnce: q.kind === 'reply' && q.last })
  return true
}
