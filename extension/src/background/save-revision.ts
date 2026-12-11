import { ensureValidSession, updateLetterOnBackend } from '../lib/auth'
import { setEntryAccounts } from '../lib/storage'
import type { CoverLetter } from '../types'

export async function saveRevisionToAccount(entry: CoverLetter): Promise<void> {
  const session = await ensureValidSession()
  if (!session || session.user.id !== entry.saveTo) return
  await updateLetterOnBackend(session.access_token, entry)
  if (!entry.account) await setEntryAccounts({ letters: { [entry.id]: session.user.id } })
}
