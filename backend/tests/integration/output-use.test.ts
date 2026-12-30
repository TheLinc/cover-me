import { afterEach, describe, expect, it } from 'vitest'
import { admin, callFunction, createUser, deleteUser, mockPosthog, type TestUser } from './helpers'

const use = (user: TestUser, body: unknown) => callFunction('applications', { token: user.token, query: { use: '1' }, body })

describe('applications ?use=1: counting what people do with a letter or tailored resume (#462)', () => {
  let user: TestUser | undefined

  afterEach(async () => {
    await deleteUser(user)
    user = undefined
  })

  it('a free account copying a letter sends one count with only the kind and the action', async () => {
    user = await createUser()
    const res = await use(user, { kind: 'letter', action: 'copy' })
    expect(res.status).toBe(200)

    expect(await mockPosthog.eventsFor('output_used', user.id)).toEqual([{
      api_key: 'phc_mock',
      event: 'output_used',
      distinct_id: user.id,
      properties: { tier: 'hosted_free', kind: 'letter', action: 'copy', $process_person_profile: false, $geoip_disable: true },
    }])
  })

  it('a copied letter can say how much of it was changed, in steps of 10', async () => {
    user = await createUser()
    expect((await use(user, { kind: 'letter', action: 'copy', changed: 30 })).status).toBe(200)
    const [event] = await mockPosthog.eventsFor('output_used', user.id)
    expect(event?.properties).toMatchObject({ kind: 'letter', action: 'copy', changed: 30 })
  })

  it('refuses a kind or action outside the fixed lists, or extra fields, and sends nothing', async () => {
    user = await createUser()
    for (const body of [
      { kind: 'answer', action: 'copy' },
      { kind: 'letter', action: 'print' },
      { kind: 'letter', action: 'copy', letter: 'Dear Acme Team' },
      { kind: 'letter', action: 'copy', changed: 35 },
      { kind: 'letter', action: 'copy', changed: '30' },
      { kind: 'resume', action: 'pdf', changed: 30 },
      'copy',
    ]) {
      expect((await use(user, body)).status).toBe(400)
    }
    expect(await mockPosthog.eventsFor('output_used', user.id)).toEqual([])
  })

  it('an account that opted out of usage counts sends nothing', async () => {
    user = await createUser()
    await admin.from('users').update({ usage_counts_opted_out_at: new Date().toISOString() }).eq('id', user.id)
    expect((await use(user, { kind: 'letter', action: 'pdf' })).status).toBe(200)
    expect(await mockPosthog.eventsFor('output_used', user.id)).toEqual([])
  })

  it('needs a signed-in account', async () => {
    const res = await callFunction('applications', { query: { use: '1' }, body: { kind: 'letter', action: 'copy' } })
    expect(res.status).toBe(401)
  })
})

describe('applications ?use=1: counting what people do with the rating card (#685)', () => {
  let user: TestUser | undefined

  afterEach(async () => {
    await deleteUser(user)
    user = undefined
  })

  it('each button sends one rating_ask count with only the action', async () => {
    user = await createUser()
    for (const action of ['shown', 'rate', 'feedback', 'dismiss']) {
      expect((await use(user, { kind: 'rating', action })).status).toBe(200)
    }
    const events = await mockPosthog.eventsFor('rating_ask', user.id, (e) => e.length >= 4)
    expect(events).toHaveLength(4)
    expect(events.map((e) => e.properties)).toEqual(expect.arrayContaining(['shown', 'rate', 'feedback', 'dismiss'].map((action) => (
      { tier: 'hosted_free', action, $process_person_profile: false, $geoip_disable: true }
    ))))
    expect(await mockPosthog.eventsFor('output_used', user.id)).toEqual([])
  })

  it('refuses an action outside the list or extra fields, and sends nothing', async () => {
    user = await createUser()
    for (const body of [
      { kind: 'rating', action: 'stars' },
      { kind: 'rating', action: 'rate', stars: 5 },
      { kind: 'rating', action: 'copy' },
      { kind: 'rating' },
    ]) {
      expect((await use(user, body)).status).toBe(400)
    }
    expect(await mockPosthog.eventsFor('rating_ask', user.id)).toEqual([])
  })

  it('an account that opted out of usage counts sends nothing', async () => {
    user = await createUser()
    await admin.from('users').update({ usage_counts_opted_out_at: new Date().toISOString() }).eq('id', user.id)
    expect((await use(user, { kind: 'rating', action: 'shown' })).status).toBe(200)
    expect(await mockPosthog.eventsFor('rating_ask', user.id)).toEqual([])
  })
})
