import http from 'node:http'
import https from 'node:https'

const real = https.request
const { hostname, port } = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL)

https.request = (options, ...rest) => {
  if (options?.host !== 'api.stripe.com') return real(options, ...rest)
  const req = http.request({ path: `/stripe${options.path}`, method: options.method, headers: options.headers, host: hostname, port }, ...rest)
  // stripe-node sends nothing until the TLS handshake it expects on an https request (#543).
  req.once('socket', (socket) => socket.once('connect', () => socket.emit('secureConnect')))
  return req
}
