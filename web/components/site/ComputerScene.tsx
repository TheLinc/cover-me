import type { CSSProperties } from 'react'

const at = (s: number) => ({ '--d': `${s}s` }) as CSSProperties

function Laptop({ lit, at: lights = 0, typed }: { lit: boolean; at?: number; typed?: boolean }) {
  const opens = lights + (typed ? 1.5 : 0.25)
  return (
    <>
      {lit && <circle className="scene-on" style={at(lights)} cx="84" cy="58" r="150" fill="url(#scene-glow)" />}
      <path d="M-20 116H188L180 125H-12Z" fill="var(--ext-border-hover)" />
      <path d="M66 116H102V118Q102 120 100 120H68Q66 120 66 118Z" fill="var(--ext-border)" />
      <rect x="-5" y="-5" width="178" height="121" rx="10" fill="var(--ext-border)" />
      <rect width="168" height="108" rx="5" fill="var(--ext-bg)" />
      {!lit && <image href="/logo.png" x="70" y="40" width="28" height="28" opacity="0.28" />}
      {lit && (
        <g className="scene-on" style={at(lights)}>
          <rect width="168" height="108" rx="5" fill="var(--paper)" />
          <path d="M0 5Q0 0 5 0H163Q168 0 168 5V20H0Z" fill="var(--panel)" />
          {[9, 16, 23].map((x) => <circle key={x} cx={x} cy="10" r="2.2" fill="var(--line)" />)}
          <rect x="32" y="4" width="128" height="12" rx="6" fill="#fff" />
          <text className={typed ? 'scene-type' : undefined} style={at(lights + 0.4)} x="39" y="12.8" fontSize="7.6" fill="var(--ink)" fontWeight="500">
            cover-me.dev/install
          </text>
          <g className="scene-pop" style={at(opens)}>
            <image href="/logo.png" x="16" y="34" width="26" height="26" />
            <text x="50" y="45" fontSize="11" fontWeight="600" fill="var(--ink)">Cover Me</text>
            <rect x="50" y="51" width="62" height="5" rx="2.5" fill="var(--line)" />
          </g>
          <g className="scene-pop" style={at(opens + 0.2)}>
            <rect x="16" y="72" width="76" height="20" rx="10" fill="var(--brand-strong)" />
            <text x="54" y="85" textAnchor="middle" fontSize="8.6" fontWeight="600" fill="#fff">Add to Chrome</text>
          </g>
          <path className="scene-cursor" style={at(opens + 0.6)} transform="translate(87 84)" d="M0 0L13.4 7.4L7.7 8.8L5.2 14.3Z" fill="var(--ink)" stroke="#fff" strokeWidth="1.3" strokeLinejoin="round" />
        </g>
      )}
    </>
  )
}

const Glow = () => (
  <defs>
    <radialGradient id="scene-glow">
      <stop offset="0" stopColor="var(--brand)" stopOpacity="0.75" />
      <stop offset="1" stopColor="var(--brand)" stopOpacity="0" />
    </radialGradient>
    <mask id="scene-trail">
      <path className="scene-trail" d={FLIGHT} fill="none" stroke="#fff" strokeWidth="6" pathLength={1} strokeDasharray="1" />
    </mask>
  </defs>
)

const FLIGHT = 'M35 88Q87 -20 139 60'

export function SendScene({ sent }: { sent: boolean }) {
  return (
    <svg viewBox="0 12 320 170" aria-hidden="true" className="w-full overflow-visible">
      <Glow />
      <g transform="translate(132 54)"><Laptop lit={sent} at={1.5} /></g>
      <rect x="10" y="84" width="50" height="95" rx="9" fill="var(--ext-border)" />
      <rect x="13.5" y="87.5" width="43" height="88" rx="6" fill="var(--ext-bg)" />
      <rect x="28" y="90.5" width="14" height="3" rx="1.5" fill="var(--ext-border)" />
      <image href="/logo.png" x="25" y="118" width="20" height="20" />
      <rect x="21" y="145" width="28" height="4" rx="2" fill="var(--ext-border-hover)" />
      <rect x="25" y="153" width="20" height="4" rx="2" fill="var(--ext-border)" />
      {sent && <path d={FLIGHT} fill="none" stroke="var(--ext-accent-soft)" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="0.1 6" mask="url(#scene-trail)" />}
      <g className={sent ? 'scene-fly-x' : undefined} transform={`translate(${sent ? 139 : 35} 0)`}>
        <g className={sent ? 'scene-fly-y' : 'scene-bob'} transform={`translate(0 ${sent ? 60 : 84})`}>
          <g transform="rotate(-8)">
            <rect x="-19" y="-13" width="38" height="26" rx="5" fill="#fff" stroke="var(--night)" strokeWidth="2" />
            <path d="M-16 -9L-3 2.2Q0 4.6 3 2.2L16 -9" fill="none" stroke="var(--brand)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </g>
      </g>
    </svg>
  )
}

export function TypeScene() {
  return (
    <svg viewBox="0 0 320 204" aria-hidden="true" className="w-full overflow-visible">
      <Glow />
      <g transform="translate(34 12) scale(1.5)"><Laptop lit at={0.3} typed /></g>
    </svg>
  )
}
