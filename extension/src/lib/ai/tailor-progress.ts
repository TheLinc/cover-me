// The writer never emits "keywordMatch": the function sends it when the writing ends, for older builds too (#653).
export function deriveTailorProgress(buffer: string, roleCount: number): string {
  if (buffer.includes('"keywordMatch"')) return 'Checking it against your resume…'
  if (/"skills"\s*:/.test(buffer)) return 'Optimizing skills…'
  if (/"projects"\s*:/.test(buffer)) return 'Tailoring projects…'
  const ex = buffer.search(/"experience"\s*:/)
  if (ex !== -1) {
    const started = Number(buffer.slice(ex).match(/"job":\s*\d+/g)?.pop()?.replace(/\D/g, '') ?? 0) + 1
    if (roleCount > 1) {
      const current = Math.min(started, roleCount)
      return `Rewriting experience (${current} of ${roleCount})…`
    }
    return 'Rewriting experience…'
  }
  if (/"summary"\s*:/.test(buffer)) return 'Writing your summary…'
  return 'Analyzing the job posting…'
}

// Finished lines only: each label change is a storage write (#92).
export function derivePlanningProgress(thinking: string): string {
  const end = Math.max(thinking.lastIndexOf('\n'), ...['. ', '! ', '? '].map((p) => thinking.lastIndexOf(p) + 1))
  const line = thinking.slice(0, end).replace(/\*\*/g, '').split(/\n+|(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean).pop()
  if (!line) return ''
  return `Planning: ${line.length > 120 ? `${line.slice(0, 119).trimEnd()}…` : line}`
}
