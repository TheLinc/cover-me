// An error message can quote the resume or the posting, and a parser quotes text that holds
// quotes of its own, so everything from the first quote to the last goes. The engine prints a few
// values with no quotes at all (#184).
const PRIVATE = [
  /(?<=Invalid regular expression: |operator to search for |Iterator value )[\s\S]*/g,
  /["`“”«»](?:[\s\S]*["`“”«»]|[\s\S]*)/g,
  /(?<!\w)['‘](?:[\s\S]*['’](?!\w)|[\s\S]*)/g,
  /\b[a-z][\w+.-]{0,20}:\/\/\S+/gi,
  /\b(?:[\w-]{1,63}\.){1,5}[a-z]{2,}\/\S*/gi,
  /[^\s@]{1,64}@\S+/g,
  /\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b/gi,
  /\b(?:cus|sub|cs)_\w+/g,
  /\b(?=\w*\d)\w{8,}\b/g,
]

export function scrub(message: string): string {
  return PRIVATE.reduce((text, re) => text.replace(re, '[removed]'), message).slice(0, 300)
}

export function describeError(err: unknown): { type: string; message: string } {
  const { message: own, code } = (err ?? {}) as { message?: unknown; code?: unknown }
  const raw = String(own ?? err ?? '')
  try {
    const { type, message } = JSON.parse(raw).error
    if (typeof type === 'string' && /^\w+$/.test(type)) return { type, message: scrub(String(message)) }
  } catch { /* not an Anthropic error body (#184) */ }
  // A database or Stripe error's code still says what failed once the quoted names are gone (#184).
  const type = typeof code === 'string' && /^\w+$/.test(code) ? code : err instanceof Error ? err.name : 'Error'
  return { type, message: scrub(raw) }
}

export function stackFrames(err: unknown) {
  const stack = err instanceof Error ? err.stack ?? '' : ''
  return [...stack.matchAll(/^ +at (?:async )?(?:([\w.$<>]+) \()?\S*?([\w.-]+\/[\w.-]+\.ts):(\d+):(\d+)\)?$/gm)]
    .map(([, fn, filename, line, col]) => ({ filename, function: fn, lineno: Number(line), colno: Number(col), in_app: true }))
    .reverse()
}
