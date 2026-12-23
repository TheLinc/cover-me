import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0'
import { json } from './cors.ts'
import { isUuid } from './history-upload.ts'
import { reportError } from './sentry.ts'

// The filter for one of an account's resumes: the one a request names, or the
// selected one for an extension that names none (#650).
export const whichResume = (id?: string): [string, string | boolean] => (id ? ['id', id] : ['selected', true])

export async function pruneFiles(supabase: SupabaseClient, userId: string): Promise<void> {
  const { error } = await supabase.rpc('prune_resume_files', { p_user_id: userId })
  if (error) reportError('Word file prune', error)
}

export function readResumeId(value: unknown): string | undefined | null {
  if (value === undefined) return undefined
  return isUuid(value) ? value : null
}

export const resumeMissing = (id?: string): Response => id
  ? json({ error: 'That resume is no longer in your account. Check which one is selected, then try again.', code: 'RESUME_GONE' }, 409)
  : json({ error: 'No resume found. Upload your resume in the extension first.' }, 400)
