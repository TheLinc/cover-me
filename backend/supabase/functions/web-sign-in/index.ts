import { createClient } from 'npm:@supabase/supabase-js@2'
import { handleCors, json } from '../_shared/cors.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SUPABASE_SECRET_KEY = Deno.env.get('SERVICE_KEY')!

// The extension's Dashboard links (#463): a one-time token the website turns
// into its own session, so the extension's session is never shared (#420).
// generateLink only builds the link; no email is sent.
Deno.serve(async (req) => {
  const cors = handleCors(req)
  if (cors) return cors

  const token = req.headers.get('Authorization')?.replace('Bearer ', '')
  if (!token) return json({ error: 'Unauthorized' }, 401)

  const supabase = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY)
  const { data: { user }, error: authError } = await supabase.auth.getUser(token)
  if (authError || !user?.email) return json({ error: 'Invalid token' }, 401)

  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const { data, error } = await supabase.auth.admin.generateLink({ type: 'magiclink', email: user.email })
  if (error) {
    console.error('[web-sign-in] generateLink failed:', error.message)
    return json({ error: 'Could not sign the website in.' }, 500)
  }
  return json({ token_hash: data.properties.hashed_token })
})
