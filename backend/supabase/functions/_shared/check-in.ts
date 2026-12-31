import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0'
import type { ClosedReason, Stage } from './application-search.ts'
import { isObject } from './history-upload.ts'
import { findJobApplication } from './job-application.ts'

const ANSWERS = ['applied', 'not_yet', 'interview', 'rejected', 'no_reply_yet', 'no_reply'] as const
type Answer = typeof ANSWERS[number]

export interface CheckIn { title: string; company: string; url: string; answer?: Answer; undo?: boolean }

export function parseCheckIn(v: unknown): CheckIn | null {
  if (!isObject(v)) return null
  const { title = '', company = '', url = '', answer, undo } = v
  if (typeof title !== 'string' || typeof company !== 'string' || typeof url !== 'string' || !(title || company || url)) return null
  if (answer !== undefined && !ANSWERS.includes(answer as Answer)) return null
  if (undo !== undefined && typeof undo !== 'boolean') return null
  return { title, company, url: url.slice(0, 2_048), answer: answer as Answer | undefined, undo }
}

// "from" keeps an answer from undoing a later move made on the board (#540).
const MOVES: Partial<Record<Answer, { from: Stage[]; stage: Stage; closed_reason: ClosedReason | null }>> = {
  interview: { from: ['applied', 'closed'], stage: 'interviewing', closed_reason: null },
  rejected: { from: ['applied', 'interviewing', 'offer', 'closed'], stage: 'closed', closed_reason: 'rejected' },
  no_reply: { from: ['applied'], stage: 'closed', closed_reason: 'no_reply' },
}

export async function checkIn(supabase: SupabaseClient, userId: string, { answer, undo, ...job }: CheckIn): Promise<{ stage: Stage; appliedAt: string | null } | { saved: boolean } | null> {
  const found = await findJobApplication(supabase, userId, job)
  if (!found) return null
  const { id, stage, applied_at, closed_reason } = found
  if (!answer) return { stage, appliedAt: applied_at }

  const now = new Date().toISOString()
  const save = async (change: object) => {
    const { data } = await supabase.from('job_applications').update(change).eq('id', id).eq('stage', stage).select('id').throwOnError()
    return { saved: data.length > 0 }
  }
  if (answer === 'applied') {
    if (undo) return stage === 'applied' ? save({ applied_at: null }) : { saved: false }
    return applied_at ? { saved: true } : save({ applied_at: now })
  }
  const move = MOVES[answer]
  if (!move) return { saved: true }
  const { from, ...to } = move
  const moved = stage === to.stage && closed_reason === to.closed_reason
  if (undo) return moved ? save({ stage: 'applied', closed_reason: null, stage_changed_at: now }) : { saved: stage === 'applied' }
  if (moved) return { saved: true }
  return from.includes(stage) ? save({ ...to, stage_changed_at: now }) : { saved: false }
}
