import { useEffect, useRef, useState } from 'react'

const GROW_MS = 800
// The rating card waits for a clear gain (#266). The ring shows any gain, so it doesn't vanish when a removed skill takes the gain under 5 (#455).
const MIN_GAIN = 5
export const scoreRose = (score?: number, before?: number) =>
  typeof score === 'number' && typeof before === 'number' && score - before >= MIN_GAIN
export const matchLabel = (score: number) => (score >= 80 ? 'Strong match' : score >= 60 ? 'Good match' : 'Partial match')
// Keep the geometry in step with the website's ScoreRing (#19).
export default function ScoreRing({ score, from, grow = true, onGrow, size = 104, label = true }: {
  score: number
  from?: number
  grow?: boolean
  onGrow?: () => void
  size?: number
  label?: boolean
}) {
  const rose = typeof from === 'number' && score > from
  const start = typeof from !== 'number' ? score : rose ? from : 0
  // Fixed at mount: the page clears `grow` once the fill starts. (#228)
  const [animate] = useState(() => grow && start < score && !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [shown, setShown] = useState(animate ? start : score)
  const last = useRef(animate ? start : score)

  // A later change, like removing an added skill (#455), moves from the last score, not from the start.
  useEffect(() => {
    const from = last.current
    last.current = score
    if (from === score || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(score)
      return
    }
    if (animate && from === start) onGrow?.()
    let frame = 0
    const t0 = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / GROW_MS)
      const eased = 1 - (1 - t) ** 3
      setShown(Math.round(from + (score - from) * eased))
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
    // onGrow is left out: a new callback each render mustn't restart the fill. (#228)
  }, [score])

  const r = 54
  const c = 2 * Math.PI * r
  const filled = (c * Math.max(0, Math.min(100, shown))) / 100
  const spoken = rose ? `Job match ${score} out of 100, up from ${from}` : `Job match ${score} out of 100`
  const ringSvg = (
    <svg className="score-ring" viewBox="0 0 132 132" width={size} height={size} role="img" aria-label={spoken}>
      <circle cx="66" cy="66" r={r} fill="none" stroke="var(--elevated)" strokeWidth="10" />
      <circle
        cx="66" cy="66" r={r} fill="none" stroke="var(--accent)" strokeWidth="10" strokeLinecap="round"
        strokeDasharray={`${filled} ${c - filled}`} transform="rotate(-90 66 66)"
      />
      {label ? <>
        <text x="66" y="70" textAnchor="middle" fill="var(--text)" fontSize="36" fontWeight="600">{shown}</text>
        <text x="66" y="92" textAnchor="middle" fill="var(--text-3)" fontSize="10" letterSpacing="1.5" className="mono">JOB MATCH</text>
      </> : <text x="66" y="81" textAnchor="middle" fill="var(--text)" fontSize="42" fontWeight="600">{shown}</text>}
    </svg>
  )
  if (!rose || from === undefined) return ringSvg
  return (
    <span className="score-ring-wrap">
      {ringSvg}
      <span
        className={animate ? 'score-gain score-gain-pop' : 'score-gain'}
        style={animate ? { animationDelay: `${GROW_MS}ms` } : undefined}
        aria-hidden="true"
        title={`Up from ${from} before tailoring`}
      >{`+${score - from}`}</span>
    </span>
  )
}
