import { createClient } from '@supabase/supabase-js'
import { afterEach, describe, expect, it } from 'vitest'
import { API_URL, callFunction, createUser, deleteUser, type TestUser } from './helpers'

// The extension's Dashboard links sign the website in with a one-time token (#463).
describe('web-sign-in', () => {
  let user: TestUser | undefined

  afterEach(async () => {
    await deleteUser(user)
    user = undefined
  })

  const website = () => createClient(API_URL, process.env.SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } })

  it('rejects requests without a valid token', async () => {
    expect((await callFunction('web-sign-in', { method: 'POST' })).status).toBe(401)
    expect((await callFunction('web-sign-in', { method: 'POST', token: 'not-a-jwt' })).status).toBe(401)
  })

  it('accepts only POST', async () => {
    user = await createUser()
    expect((await callFunction('web-sign-in', { token: user.token })).status).toBe(405)
  })

  it('returns a token that signs the website in as the same user, once', async () => {
    user = await createUser()
    const res = await callFunction('web-sign-in', { method: 'POST', token: user.token })
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(Object.keys(body)).toEqual(['token_hash'])

    const { data, error } = await website().auth.verifyOtp({ token_hash: body.token_hash, type: 'magiclink' })
    expect(error).toBeNull()
    expect(data.user?.id).toBe(user.id)
    expect(data.session?.access_token).not.toBe(user.token)

    const again = await website().auth.verifyOtp({ token_hash: body.token_hash, type: 'magiclink' })
    expect(again.error).not.toBeNull()
  })

  it("leaves the extension's own session working", async () => {
    user = await createUser()
    const { token_hash } = await (await callFunction('web-sign-in', { method: 'POST', token: user.token })).json()
    await website().auth.verifyOtp({ token_hash, type: 'magiclink' })
    expect((await callFunction('web-sign-in', { method: 'POST', token: user.token })).status).toBe(200)
  })
})
