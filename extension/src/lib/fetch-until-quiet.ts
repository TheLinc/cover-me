// A total limit would cut off a long generation that is still sending; this
// one only fails a call that has gone quiet: no headers or body bytes for ms (#470).
export async function fetchUntilQuiet(url: string, init: RequestInit, ms: number): Promise<Response> {
  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  const quiet = () => {
    clearTimeout(timer)
    timer = setTimeout(() => controller.abort(new Error(`The connection stopped responding for ${Math.round(ms / 1000)} seconds, so Cover Me stopped waiting. Check your internet and try again.`)), ms)
  }
  quiet()
  const res = await fetch(url, { ...init, signal: init.signal ? AbortSignal.any([controller.signal, init.signal]) : controller.signal })
  // Chrome gives a 204 a body stream, but a Response built with one throws (#470).
  if (!res.body || [204, 205, 304].includes(res.status)) { clearTimeout(timer); return res }
  quiet()
  const body = res.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, out) {
      quiet()
      out.enqueue(chunk)
    },
    flush() {
      clearTimeout(timer)
    },
  }))
  const quietRes = new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers })
  // Chrome's json() and text() report this abort as "Failed to fetch", dropping the message above (#470).
  const keepMessage = <T>(read: () => Promise<T>) => () => read().catch((err: unknown) => {
    throw controller.signal.aborted ? controller.signal.reason : err
  })
  return Object.assign(quietRes, {
    json: keepMessage(() => Response.prototype.json.call(quietRes)),
    text: keepMessage(() => Response.prototype.text.call(quietRes)),
  })
}
