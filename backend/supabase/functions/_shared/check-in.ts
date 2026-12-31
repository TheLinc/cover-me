import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0'
import type { Stage } from './application-search.ts'
import { isObject } from './history-upload.ts'
import { findJobApplication } from './job-application.ts'

const ANSWERS = ['applied', 'not_yet', 'interview', 'rejected', 'no_reply_yet', 'no_reply', 'undo_yes', 'undo_reply'] as const
type Answer = typeof ANSWERS[number]

export interface CheckIn { title: string; company: string; url: string; answer?: Answer }

export function parseCheckIn(v: unknown): CheckIn | null {
  if (!isObject(v)) return null
  const { title = '', company = '', url = '', answer } = v
  if (typeof title !== 'string' || typeof company !== 'string' || typeof url !== 'string' || !(title || company || url)) return null
  if (answer !== undefined && !ANSWERS.includes(answer as Answer)) return null
  return { title, company, url: url.slice(0, 2_048), answer: answer as Answer | undefined }
}

// "from" keeps an answer from undoing a later move made on the board (#540).
const MOVES: Partial<Record<Answer, { from: Stage[]; to: { stage: Stage; closed_reason: string | null } }>> = {
  interview: { from: ['applied', 'closed'], to: { stage: 'interviewing', closed_reason: null } },
  rejected: { from: ['applied', 'interviewing', 'offer', 'closed'], to: { stage: 'closed', closed_reason: 'rejected' } },
  no_reply: { from: ['applied'], to: { stage: 'closed', closed_reason: 'no_reply' } },
  undo_reply: { from: ['interviewing', 'closed'], to: { stage: 'applied', closed_reason: null } },
}

export async function checkIn(supabase: SupabaseClient, userId: string, { answer, ...job }: CheckIn): Promise<{ stage: Stage; appliedAt: string | null } | null> {
  const found = await findJobApplication(supabase, userId, job)
  if (!found) return null
  const now = new Date().toISOString()
  const row = supabase.from('job_applications')
  const move = answer && MOVES[answer]
  if (answer === 'applied') await row.update({ applied_at: now }).eq('id', found.id).is('applied_at', null).throwOnError()
  else if (answer === 'undo_yes') await row.update({ applied_at: null }).eq('id', found.id).eq('stage', 'applied').throwOnError()
  else if (move) await row.update({ ...move.to, stage_changed_at: now }).eq('id', found.id).in('stage', move.from).throwOnError()
  return { stage: found.stage, appliedAt: found.applied_at }
}
