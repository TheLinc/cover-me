export function PartyPopper() {
  return (
    <svg viewBox="0 0 24 24" width={20} height={20} fill="none" aria-hidden className="overflow-visible">
      <path d="M1.7 20.9 6.4 8.4c.3-.8 1.2-1 2-.6 3.3 1.5 6.3 4.5 7.8 7.8.4.8.2 1.7-.6 2L3.1 22.3c-.9.3-1.7-.5-1.4-1.4Z" fill="var(--brand)" />
      <path d="m4.7 12.9 6.4 6.4-3.1 1.2-4.5-4.5 1.2-3.1Z" fill="#C7D2FE" />
      <ellipse cx="11.7" cy="12.3" rx="6" ry="2.3" transform="rotate(45 11.7 12.3)" fill="var(--brand-deep)" />
      <g className="origin-[50%_50%] transition-transform duration-300 ease-out group-hover:scale-[1.18] group-hover:rotate-6" strokeWidth="1.9" strokeLinecap="round">
        <path d="M11.6 10.8c-.6-2.8.4-4.2 1.6-5.2 1-.9 1-2.2.3-3.6" stroke="var(--gap)" />
        <path d="M13.3 12.5c2.7.7 4-.3 5.2-1.5 1-.9 2.3-1 3.8-.3" stroke="var(--offer)" />
        <path d="m13.6 10.3 3.6-3.7" stroke="#EAB308" />
        <circle cx="19.7" cy="3.9" r="1.6" fill="#EC4899" />
        <circle cx="8.3" cy="3.6" r="1.3" fill="var(--offer)" />
        <circle cx="20.8" cy="15.6" r="1.3" fill="var(--brand)" />
      </g>
    </svg>
  )
}
