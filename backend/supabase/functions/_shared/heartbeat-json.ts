import { corsHeaders } from './cors.ts'

// Chrome stops an extension service worker whose fetch() gets no response for
// 30 s, and some answers take longer: a letter's write, check and fix calls
// (#453), or the parse of a long resume (31 s). So
// the headers go out now and a space every HEARTBEAT_MS until the JSON is ready; JSON
// parsers skip leading whitespace, so the published extension reads it
// unchanged. The status is already 200 by then, so a late failure is
// reported as { error } in the body (#131).
// The runtime only notices a client that hung up when it next writes to it, and Cancel
// should stop the run's model calls within a second or two (#482).
export const HEARTBEAT_MS = 1000

// With ndjson, the heartbeat is a blank line, each emit() is a line of its own, and the
// result ends the stream as {type:'done',…} or {type:'error',error}, so a client that asked
// for it can show progress; without it emit() does nothing (#519).
export function heartbeatJson(
  name: string,
  failure: string,
  work: (gone: AbortSignal, emit: (event: Record<string, unknown>) => void) => Promise<Record<string, unknown>>,
  ndjson = false,
): Response {
  const enc = new TextEncoder()
  let beat: ReturnType<typeof setInterval> | undefined
  const hangUp = new AbortController()
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (s: string) => {
        try { controller.enqueue(enc.encode(s)) } catch { /* client went away (#131) */ }
      }
      const pad = ndjson ? '\n' : ' '
      send(pad)
      beat = setInterval(() => send(pad), HEARTBEAT_MS)
      const emit = (event: Record<string, unknown>) => { if (ndjson) send(JSON.stringify(event) + '\n') }
      let result: Record<string, unknown>
      try {
        result = await work(hangUp.signal, emit)
      } catch (err) {
        console.error(`${name} error:`, err instanceof Error ? err.message : String(err))
        result = { error: failure }
      }
      clearInterval(beat)
      send(ndjson ? JSON.stringify({ type: result.error ? 'error' : 'done', ...result }) + '\n' : JSON.stringify(result))
      try { controller.close() } catch { /* already closed (#131) */ }
    },
    cancel() {
      clearInterval(beat)
      hangUp.abort()
    },
  })
  return new Response(body, { headers: { ...corsHeaders, 'Content-Type': ndjson ? 'application/x-ndjson' : 'application/json' } })
}
