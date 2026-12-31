import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { FAKE_URL } from './session'

// web-e2e has no database in CI, and the dashboard reads Supabase from the server, where page.route can't
// reach. The real install-link function is covered in backend/tests/integration/install-link.test.ts (#610).
const RESENDS = 3
type User = { id: string; email: string; sent: number; confirmed: boolean; madeSomething: boolean }
type Body = { email?: string; password?: string; auth_code?: string; refresh_token?: string; again?: boolean }

export async function fakeSignUps() {
  const users = new Map<string, User>()

  function userFor(email: string) {
    const known = [...users.values()].find((u) => u.email === email)
    if (known) return known
    const user = { id: randomUUID(), email, sent: 0, confirmed: false, madeSomething: false }
    users.set(user.id, user)
    return user
  }

  const authUser = ({ id, email }: User) => ({ id, email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() })
  const session = (user: User) => ({
    access_token: user.id, refresh_token: user.id, token_type: 'bearer', expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600, user: authUser(user),
  })
  const allowance = (limit: number) => ({ kind: 'starter', limit, used: 0, remaining: limit, allowed: true, resets_at: null, pro_daily: 25 })

  const routes: Record<string, (user: User, body: Body) => object | null | undefined> = {
    'POST /auth/v1/signup': (_, body) => authUser(userFor(body.email!)),
    'POST /auth/v1/verify': (_, body) => session(Object.assign(userFor(body.email!), { confirmed: true })),
    'POST /auth/v1/token': (_, body) => {
      if (body.password && !userFor(body.email!).confirmed) return undefined
      const user = body.password ? userFor(body.email!) : users.get((body.auth_code ?? body.refresh_token)!)
      return user && session(user)
    },
    'GET /auth/v1/user': (user) => authUser(user),
    'GET /rest/v1/users': (user) => ({ tier: 'hosted_free', stripe_customer_id: null, install_email_sent_at: user.sent ? new Date().toISOString() : null }),
    'GET /rest/v1/rate_limits': (user) => user.madeSomething ? [{ date: '2026-12-16' }] : [],
    'POST /rest/v1/rpc/my_generation_allowance': () => allowance(10),
    'POST /rest/v1/rpc/my_answer_allowance': () => allowance(5),
    'GET /functions/v1/applications': () => ({ applications: [], total: 0 }),
    'POST /functions/v1/install-link': (user, { again }) => {
      if (again && user.sent > RESENDS) return null
      if (again || !user.sent) user.sent++
      return { emailed: true, left: RESENDS + 1 - user.sent }
    },
  }

  const server = createServer(async (req, res) => {
    res.setHeader('connection', 'close')
    const url = new URL(req.url!, FAKE_URL)
    let text = ''
    for await (const chunk of req) text += chunk
    const headers = { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
    // '*' doesn't cover Authorization: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Access-Control-Allow-Headers
    if (req.method === 'OPTIONS') return res.writeHead(204, { ...headers, 'access-control-allow-headers': req.headers['access-control-request-headers'] ?? '*' }).end()
    const reply = (status: number, json: unknown) => res.writeHead(status, headers).end(JSON.stringify(json))

    if (url.pathname === '/made-something') {
      userFor(url.searchParams.get('email')!).madeSomething = true
      return reply(200, {})
    }
    if (url.pathname === '/sent') return reply(200, userFor(url.searchParams.get('email')!).sent)
    if (url.pathname === '/auth/v1/authorize') {
      const back = new URL(url.searchParams.get('redirect_to')!)
      back.searchParams.set('code', userFor(`google-${randomUUID()}@example.com`).id)
      return res.writeHead(302, { location: back.toString() }).end()
    }
    const route = routes[`${req.method} ${url.pathname}`]
    if (!route) return reply(404, { error: 'Not in the stub' })
    const user = users.get(req.headers.authorization?.replace('Bearer ', '') ?? '')
    if (!user && !url.pathname.startsWith('/auth/v1/')) return reply(401, { error: 'Invalid token' })
    if (!user && url.pathname === '/auth/v1/user') return reply(403, { code: 'session_not_found', message: 'Session not found' })
    const json = route(user!, text ? JSON.parse(text) : {})
    if (json === undefined) return reply(400, { error: 'Unknown token' })
    return json === null ? reply(429, { error: "That's the most we can send.", left: 0 }) : reply(200, json)
  })
  await new Promise<void>((resolve) => server.listen(Number(new URL(FAKE_URL).port), '127.0.0.1', resolve))

  return {
    close: () => new Promise<void>((resolve) => {
      server.close(() => resolve())
      server.closeAllConnections()
    }),
  }
}
