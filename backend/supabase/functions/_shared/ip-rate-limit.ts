// Never log or store the IP; only its HMAC is stored (#3).
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0'
import { reportError } from './sentry.ts'

// Callers refuse the call on 'unavailable', since letting it through would lift
// the limit for anyone who can provoke the failure (#3). scrape keeps the bare
// IP as its key, as it was before the other functions shared this (#130).
export async function checkIpRateLimit(
  supabase: SupabaseClient,
  req: Request,
  fn: string,
  perMinute: number,
  perDay: number,
): Promise<'ok' | 'over' | 'unavailable'> {
  const key = clientKey(req, fn)
  const { data, error } = await supabase.rpc('check_scrape_rate_limit', {
    p_ip_hash: await ipHash(fn === 'scrape' ? key : `${fn}:${key}`),
    p_per_minute: perMinute,
    p_per_day: perDay,
  })
  if (error) {
    reportError(`${fn}: rate limit check`, error)
    return 'unavailable'
  }
  return data === true ? 'ok' : 'over'
}

// Cloudflare overwrites cf-connecting-ip. A client can only add entries before
// the last x-forwarded-for one, so only that one is trusted (#3).
function clientKey(req: Request, fn: string): string {
  const ip = req.headers.get('cf-connecting-ip')?.trim() ||
    req.headers.get('x-forwarded-for')?.split(',').map((s) => s.trim()).filter(Boolean).at(-1)
  if (!ip) {
    console.warn(`${fn}: no client IP header; using the shared bucket`)
    return 'unknown'
  }
  return rateKey(ip)
}

// IPv6 is limited per /64, since one subscriber usually holds a whole /64 (#3).
function rateKey(ip: string): string {
  const v4 = ip.match(/^(?:::ffff:)?(\d{1,3}(?:\.\d{1,3}){3})$/i)
  if (v4) return v4[1]
  if (!ip.includes(':')) return ip
  const addr = ip.split('%')[0].toLowerCase()
  const [head, tail] = addr.split('::')
  const h = head ? head.split(':') : []
  const t = tail ? tail.split(':') : []
  const groups = tail === undefined ? h : [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill('0'), ...t]
  return groups.slice(0, 4).map((g) => parseInt(g || '0', 16).toString(16)).join(':') + '::/64'
}

// An HMAC, since a plain SHA-256 of an IPv4 address can be brute-forced. Its key
// comes from ENCRYPTION_KEY, so there's no new secret to set (#3).
let hmacKey: Promise<CryptoKey> | undefined
async function ipHash(ip: string): Promise<string> {
  hmacKey ??= (async () => {
    const hex = Deno.env.get('ENCRYPTION_KEY') ?? ''
    const master = await crypto.subtle.importKey(
      'raw', new Uint8Array(hex.match(/.{2}/g)!.map((b) => parseInt(b, 16))), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
    const derived = await crypto.subtle.sign('HMAC', master, new TextEncoder().encode('scrape-rate-limit-v1'))
    return crypto.subtle.importKey('raw', derived, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  })()
  const mac = await crypto.subtle.sign('HMAC', await hmacKey, new TextEncoder().encode(ip))
  return Array.from(new Uint8Array(mac), (b) => b.toString(16).padStart(2, '0')).join('')
}
