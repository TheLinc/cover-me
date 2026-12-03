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
  const res = await fetch(url, { ...init, signal: controller.signal })
  if (!res.body) {
    clearTimeout(timer)
    return res
  }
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
  return new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers })
}
