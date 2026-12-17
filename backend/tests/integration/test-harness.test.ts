import { Agent, request } from 'node:http'
import type { Socket } from 'node:net'
import { describe, expect, it } from 'vitest'
import { MOCK_PORT } from '../global-setup'

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

describe('test harness', () => {
  // The edge runtime reuses pooled connections to the mock. One the mock closed
  // as the runtime reused it dropped a resume parse in CI (#563).
  it('a connection to the mock that sits idle for 7 s is still open for the next request', async () => {
    const agent = new Agent({ keepAlive: true, maxSockets: 1 })
    const get = () => new Promise<Socket>((resolve, reject) => {
      const req = request({ host: '127.0.0.1', port: MOCK_PORT, path: '/__mock/requests', agent }, (res) => {
        res.resume()
        res.on('end', () => resolve(req.socket!))
      })
      req.on('error', reject)
      req.end()
    })
    try {
      const first = await get()
      await sleep(7_000)
      expect(first.destroyed).toBe(false)
      expect(await get()).toBe(first)
    } finally {
      agent.destroy()
    }
  })
})
