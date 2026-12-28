import type { CSSProperties } from 'react'
import { cn } from '@/lib/utils'

const SHEET = 'absolute -bottom-9 left-1/2 -ml-[54px] flex h-[138px] w-[108px] flex-col gap-[7px] rounded-lg bg-surface p-3.5 shadow-[0_0_0_1px_rgba(30,27,75,0.06),0_10px_24px_-10px_rgba(30,27,75,0.3)] transition-all duration-500 ease-out'

const SCRAPS = [
  [-158, 22, 20, 'bg-brand'], [-142, 78, 64, 'bg-gap'], [-126, 34, -28, 'bg-offer'], [-112, 104, 12, 'bg-brand-strong'],
  [-88, 60, 48, 'bg-gap'], [-74, 18, -50, 'bg-brand'], [74, 24, 38, 'bg-offer'], [90, 72, -18, 'bg-brand'],
  [108, 108, 56, 'bg-gap'], [124, 38, -40, 'bg-brand-strong'], [138, 84, 24, 'bg-offer'], [154, 28, -62, 'bg-gap'],
] as const

function Lines({ widths }: { widths: string[] }) {
  return widths.map((width, i) => <span key={i} className={cn('h-[5px] shrink-0 rounded-full', i ? 'bg-panel' : 'mb-1 bg-brand')} style={{ width }} />)
}

export function HiredPapers({ hired }: { hired: boolean }) {
  return (
    <div aria-hidden className={cn('relative -mx-6 -mt-6 h-[148px] overflow-hidden transition-colors duration-500', hired ? 'bg-offer-tint' : 'bg-brand-tint')}>
      <div className={cn(SHEET, hired ? 'translate-y-28 -rotate-[24deg]' : '-translate-x-[70px] translate-y-3 -rotate-[10deg]')}><Lines widths={['46%', '100%', '88%', '96%', '70%']} /></div>
      <div className={cn(SHEET, hired ? 'translate-y-28 rotate-[24deg]' : 'translate-x-[70px] translate-y-3 rotate-[9deg]')}><Lines widths={['58%', '92%', '100%', '80%', '94%']} /></div>
      {hired && SCRAPS.map(([x, y, r, color], i) => (
        <span key={i} className={cn('hired-scrap absolute left-1/2 top-0 h-3 w-[7px] rounded-[2px]', color)} style={{ '--x': `${x}px`, '--y': `${y}px`, '--r': `${r}deg` } as CSSProperties} />
      ))}
      <div className={cn(SHEET, hired && '-translate-y-2')}>
        <Lines widths={['52%', '100%', '90%', '97%', '84%', '62%']} />
        {hired && <span className="hired-stamp absolute left-1/2 top-[38px] rounded-md border-[2.5px] border-offer bg-surface px-2.5 py-1 text-[19px] font-bold leading-none tracking-[-0.02em] text-offer-ink">Hired</span>}
      </div>
    </div>
  )
}
