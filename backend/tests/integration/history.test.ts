import { randomUUID } from 'node:crypto'
import { afterEach, describe, expect, it } from 'vitest'
import { admin, callFunction, createUser, deleteUser, JOB, type TestUser } from './helpers'

describe('history sync', () => {
  let user: TestUser | undefined

  afterEach(async () => {
    await deleteUser(user)
    user = undefined
  })

  it.each(['letters', 'applications'])('%s: free users get 403', async (name) => {
    user = await createUser()
    const res = await callFunction(name, { token: user.token })
    expect(res.status).toBe(403)
  })

  it('saves a letter, lists it, and groups it under its job application', async () => {
    user = await createUser('hosted_pro')
    const id = randomUUID()

    const save = await callFunction('letters', {
      token: user.token,
      body: { id, job: JOB, letter: 'Dear Acme Team, ...', createdAt: new Date().toISOString() },
    })
    expect(save.status).toBe(200)

    const { data: stored } = await admin.from('cover_letters').select('letter_encrypted').eq('id', id).single()
    expect(stored?.letter_encrypted).not.toContain('Dear Acme')

    const letters = await (await callFunction('letters', { token: user.token })).json()
    expect(letters.letters).toHaveLength(1)
    expect(letters.letters[0]).toMatchObject({ id, letter: 'Dear Acme Team, ...', job: { company: 'Acme', url: JOB.url } })

    const apps = await (await callFunction('applications', { token: user.token })).json()
    expect(apps.applications).toHaveLength(1)
    expect(apps.applications[0].coverLetters.map((c: { id: string }) => c.id)).toEqual([id])
  })

  it('saves a letter for a job without a link that matches two saved ones by company (#624)', async () => {
    user = await createUser('hosted_pro')
    await admin.from('job_applications').insert([
      { user_id: user.id, company: 'Acme', title: 'Analyst' },
      { user_id: user.id, company: 'Acme', title: 'Engineer' },
    ])
    const save = await callFunction('letters', {
      token: user.token,
      body: { id: randomUUID(), job: { company: 'Acme' }, letter: 'Dear Acme Team, ...', createdAt: new Date().toISOString() },
    })
    expect(save.status).toBe(200)
  })

  describe('deleting one file from a job (#546)', () => {
    const letter = (id: string) => ({ id, job: JOB, letter: 'Dear Acme Team, ...', createdAt: '2026-12-01T10:00:00Z' })
    const resume = (id: string) => ({ id, job: JOB, createdAt: '2026-12-01T10:00:00Z', resume: { name: 'Pat', atsScore: 80, atsGaps: [] } })
    const upload = async (u: TestUser, letters: string[], tailored: string[]) =>
      expect((await callFunction('applications', { token: u.token, body: { letters: letters.map(letter), tailored: tailored.map(resume) } })).status).toBe(200)
    const del = (u: TestUser, query: Record<string, string>) => callFunction('applications', { method: 'DELETE', token: u.token, query })
    const files = async (u: TestUser) => {
      const { applications } = await (await callFunction('applications', { token: u.token, query: { summary: '1' } })).json()
      return applications.map((a: { coverLetters: { id: string }[]; tailoredResumes: { id: string }[] }) => ({ letters: a.coverLetters.map((l) => l.id), resumes: a.tailoredResumes.map((r) => r.id) }))
    }

    it('takes only that file, and the job stays when its last one goes', async () => {
      user = await createUser('hosted_pro')
      const [l1, l2, r1] = [randomUUID(), randomUUID(), randomUUID()]
      await upload(user, [l1, l2], [r1])

      expect((await del(user, { letter: l1 })).status).toBe(200)
      expect(await files(user)).toEqual([{ letters: [l2], resumes: [r1] }])
      expect((await del(user, { resume: r1 })).status).toBe(200)
      expect((await del(user, { letter: l2 })).status).toBe(200)
      expect(await files(user)).toEqual([{ letters: [], resumes: [] }])
      expect((await del(user, { letter: l2 })).status).toBe(404)
    })

    it("refuses a bad id, and never touches another account's file", async () => {
      user = await createUser('hosted_pro')
      const other = await createUser('hosted_pro')
      const [l1, r1] = [randomUUID(), randomUUID()]
      await upload(user, [l1], [r1])
      try {
        expect((await del(user, { letter: 'nope' })).status).toBe(400)
        expect((await del(user, { resume: '' })).status).toBe(400)
        expect((await del(user, { letter: r1 })).status).toBe(404)
        expect((await del(other, { letter: l1 })).status).toBe(404)
        expect((await del(other, { resume: r1 })).status).toBe(404)
        expect(await files(user)).toEqual([{ letters: [l1], resumes: [r1] }])
      } finally {
        await deleteUser(other)
      }
    })

    it('deletes the Word file a resume was made in once nothing uses it', async () => {
      user = await createUser('hosted_pro')
      const id = randomUUID()
      const hash = 'a'.repeat(64)
      await admin.from('resume_files').insert({ user_id: user.id, hash, docx_encrypted: 'x', structured_encrypted: 'x' }).throwOnError()
      const entry = resume(id)
      await callFunction('applications', { token: user.token, body: { letters: [], tailored: [{ ...entry, resume: { ...entry.resume, sourceHash: hash } }] } })
      const kept = async () => (await admin.from('resume_files').select('hash').eq('user_id', user!.id)).data
      expect(await kept()).toHaveLength(1)
      expect((await del(user, { resume: id })).status).toBe(200)
      expect(await kept()).toEqual([])
    })
  })

  it('updating a saved letter replaces the text the account returns', async () => {
    user = await createUser('hosted_pro')
    const id = randomUUID()
    await callFunction('letters', { token: user.token, body: { id, job: JOB, letter: 'Before the answers', createdAt: new Date().toISOString() } })

    const update = await callFunction('letters', { method: 'PATCH', token: user.token, query: { id }, body: { letter: 'With the answers' } })
    expect(update.status).toBe(200)

    const letters = await (await callFunction('letters', { token: user.token })).json()
    expect(letters.letters).toHaveLength(1)
    expect(letters.letters[0]).toMatchObject({ id, letter: 'With the answers', job: { company: 'Acme' } })
  })

  it('free users cannot update a letter', async () => {
    user = await createUser()
    const res = await callFunction('letters', { method: 'PATCH', token: user.token, query: { id: randomUUID() }, body: { letter: 'x' } })
    expect(res.status).toBe(403)
  })

  it('rejects an update over 20,000 characters', async () => {
    user = await createUser('hosted_pro')
    const id = randomUUID()
    await callFunction('letters', { token: user.token, body: { id, job: JOB, letter: 'original', createdAt: new Date().toISOString() } })
    const res = await callFunction('letters', { method: 'PATCH', token: user.token, query: { id }, body: { letter: 'x'.repeat(20_001) } })
    expect(res.status).toBe(400)
  })

  it("cannot update another user's letter", async () => {
    const other = await createUser('hosted_pro')
    try {
      user = await createUser('hosted_pro')
      const id = randomUUID()
      await callFunction('letters', { token: other.token, body: { id, job: JOB, letter: 'original', createdAt: new Date().toISOString() } })

      const res = await callFunction('letters', { method: 'PATCH', token: user.token, query: { id }, body: { letter: 'replaced' } })
      expect(res.status).toBe(404)

      const theirs = await (await callFunction('letters', { token: other.token })).json()
      expect(theirs.letters[0].letter).toBe('original')
    } finally {
      await deleteUser(other)
    }
  })

  it('rejects a letter over 20,000 characters', async () => {
    user = await createUser('hosted_pro')
    const res = await callFunction('letters', {
      token: user.token,
      body: { id: randomUUID(), job: JOB, letter: 'x'.repeat(20_001), createdAt: new Date().toISOString() },
    })
    expect(res.status).toBe(400)
  })

  it('reuses one job application for two letters with the same URL', async () => {
    user = await createUser('hosted_pro')
    for (let i = 0; i < 2; i++) {
      await callFunction('letters', {
        token: user.token,
        body: { id: randomUUID(), job: JOB, letter: `Letter ${i}`, createdAt: new Date().toISOString() },
      })
    }
    const apps = await (await callFunction('applications', { token: user.token })).json()
    expect(apps.applications).toHaveLength(1)
    expect(apps.applications[0].coverLetters).toHaveLength(2)
  })

  it('deleting an application removes its letters', async () => {
    user = await createUser('hosted_pro')
    await callFunction('letters', {
      token: user.token,
      body: { id: randomUUID(), job: JOB, letter: 'Letter', createdAt: new Date().toISOString() },
    })
    const apps = await (await callFunction('applications', { token: user.token })).json()

    const del = await callFunction('applications', { method: 'DELETE', token: user.token, query: { id: apps.applications[0].id } })
    expect(del.status).toBe(200)

    const letters = await (await callFunction('letters', { token: user.token })).json()
    expect(letters.letters).toHaveLength(0)
  })

  it("cannot delete another user's letter", async () => {
    user = await createUser('hosted_pro')
    const other = await createUser('hosted_pro')
    try {
      const id = randomUUID()
      await callFunction('letters', {
        token: other.token,
        body: { id, job: JOB, letter: 'Theirs', createdAt: new Date().toISOString() },
      })
      await callFunction('letters', { method: 'DELETE', token: user.token, query: { id } })
      const { data } = await admin.from('cover_letters').select('id').eq('id', id)
      expect(data).toHaveLength(1)
    } finally {
      await deleteUser(other)
    }
  })

  it("letters POST never overwrites another user's letter, or leaves an empty application", async () => {
    const other = await createUser('hosted_pro')
    try {
      user = await createUser('hosted_pro')
      const id = randomUUID()
      await callFunction('letters', { token: other.token, body: { id, job: JOB, letter: 'original', createdAt: new Date().toISOString() } })
      const res = await callFunction('letters', { token: user.token, body: { id, job: JOB, letter: 'replaced', createdAt: new Date().toISOString() } })
      expect(res.status).toBe(200)

      const { data } = await admin.from('cover_letters').select('user_id').eq('id', id).single()
      expect(data?.user_id).toBe(other.id)
      const theirs = await (await callFunction('letters', { token: other.token })).json()
      expect(theirs.letters[0].letter).toBe('original')
      const { data: apps } = await admin.from('job_applications').select('id').eq('user_id', user.id)
      expect(apps).toHaveLength(0)
    } finally {
      await deleteUser(other)
    }
  })
})
