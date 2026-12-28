// Derives a human-readable progress label from the model's accumulating JSON
// output during a tailor generation. The delta schema emits its keys in a fixed
// order (summary → experience → projects → skills), and a "keywordMatch" follows once the writing ends, so the last
// key seen tells us which stage the model is in. Used by both the BYOK path
// (raw model stream) and the hosted path (NDJSON deltas from the Edge Function).
export function deriveTailorProgress(buffer: string, roleCount: number): string {
  if (buffer.includes('"keywordMatch"')) return 'Checking it against your resume…'
  if (buffer.includes('"skills"')) return 'Optimizing skills…'
  if (buffer.includes('"projects"')) return 'Tailoring projects…'
  const ex = buffer.indexOf('"experience"')
  if (ex !== -1) {
    // Each role's bullets array opens with a "bullets" key — count them to know
    // which role the model is currently rewriting.
    const started = (buffer.slice(ex).match(/"bullets"/g) ?? []).length
    if (roleCount > 1) {
      const current = Math.max(1, Math.min(started, roleCount))
      return `Rewriting experience (${current} of ${roleCount})…`
    }
    return 'Rewriting experience…'
  }
  if (buffer.includes('"summary"')) return 'Writing your summary…'
  return 'Analyzing the job posting…'
}

// While the model plans: its thinking summary's latest finished line (a heading
// or a sentence with more text after it), as "Planning: <line>". '' until one
// is finished. Finished lines only, so the label changes once a sentence, not
// on every fragment (each change is a storage write).
export function derivePlanningProgress(thinking: string): string {
  const end = Math.max(thinking.lastIndexOf('\n'), ...['. ', '! ', '? '].map((p) => thinking.lastIndexOf(p) + 1))
  const line = thinking.slice(0, end).replace(/\*\*/g, '').split(/\n+|(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean).pop()
  if (!line) return ''
  return `Planning: ${line.length > 120 ? `${line.slice(0, 119).trimEnd()}…` : line}`
}
