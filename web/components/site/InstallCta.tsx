import type { ReactNode } from 'react'
import { SendToComputer } from '@/components/site/SendToComputer'
import { PLAN_LIMITS as L } from '@/lib/limits'
import { cn, storeUrl } from '@/lib/utils'

const INSTALL = 'inline-flex items-center gap-2 bg-brand-strong text-white font-semibold text-[14px] px-5 py-2.5 rounded-[8px] hover:bg-brand-deep transition-colors'

export function InstallCta({ heading, placement, className, children }: { heading: string; placement: string; className?: string; children?: ReactNode }) {
  return (
    <div className={cn('soft-card p-10 text-center', className)}>
      <h2 className="text-[22px] text-foreground mb-3">{heading}</h2>
      <p className="text-[15px] text-muted-foreground mb-6 max-w-[460px] mx-auto leading-[1.7]">
        Free forever with your own API key, or {L.free_starter} hosted generations to start, then {L.free_weekly} a week. No credit card required.
      </p>
      <div className="flex gap-3 justify-center flex-wrap">
        <a href={storeUrl(placement)} target="_blank" rel="noreferrer" className={cn(INSTALL, '[@media(pointer:coarse)]:hidden')}>
          Install free · Chrome
        </a>
        <SendToComputer placement={placement} className={cn(INSTALL, '[@media(pointer:fine)]:hidden')}>
          Send this to my computer
        </SendToComputer>
        {children}
      </div>
    </div>
  )
}
