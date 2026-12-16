import https from 'node:https'
import http from 'node:http'

const real = https.request
const { hostname, port } = new URL(process.env.E2E_FAKE_URL)

https.request = (options, ...rest) =>
  options?.host === 'api.stripe.com'
    ? http.request({ path: `/stripe${options.path}`, method: options.method, headers: options.headers, host: hostname, port }, ...rest)
    : real(options, ...rest)
