import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { handleCors, json } from '../_shared/cors.ts'
import { reportAs, reportError, serveHosted } from '../_shared/sentry.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SUPABASE_SECRET_KEY = Deno.env.get('SERVICE_KEY')!

// A token the website redeems for a session of its own, so the extension's is never shared (#463).
serveHosted('web-sign-in', async (req) => {
  const cors = handleCors(req)
  if (cors) return cors

  const token = req.headers.get('Authorization')?.replace('Bearer ', '')
  if (!token) return json({ error: 'Unauthorized' }, 401)

  const supabase = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY)
  const { data: { user }, error: authError } = await supabase.auth.getUser(token)
  if (authError || !user?.email) return json({ error: 'Invalid token' }, 401)
  reportAs(user.id)

  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const { data, error } = await supabase.auth.admin.generateLink({ type: 'magiclink', email: user.email })
  if (error) {
    reportError('Sign-in link', error)
    return json({ error: 'Could not sign the website in.' }, 500)
  }
  return json({ token_hash: data.properties.hashed_token })
})
