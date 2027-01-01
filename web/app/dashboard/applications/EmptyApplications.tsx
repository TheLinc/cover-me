import { ArrowUpRightIcon } from '@phosphor-icons/react/dist/ssr'
import { storeUrl } from '@/lib/utils'

export function EmptyApplications({ pro }: { pro: boolean }) {
  return (
    <div className="flex flex-col items-start gap-1.5 rounded-[20px] border border-dashed border-line px-5 py-7 sm:px-6">
      <p className="text-[15px] font-semibold text-ink">No applications yet</p>
      <p className="max-w-[46ch] text-[13.5px] text-ink-2">
        {pro
          ? 'Jobs you add, and letters and tailored resumes you make in the extension, appear here on every device.'
          : 'Jobs you add, or make a letter or resume for in the extension, appear here.'}
      </p>
      <p className="max-w-[46ch] text-[13.5px] text-ink-2">Already keep a list in a spreadsheet or another tracker? Bring it here with Import jobs.</p>
      <p className="max-w-[46ch] text-[13.5px] text-ink-2 [@media(pointer:fine)]:hidden">
        You can add and track jobs here. To write letters and resumes, add the Cover Me extension in Chrome on a computer at cover-me.dev/install.
      </p>
      <p className="max-w-[46ch] text-[13.5px] text-ink-2 [@media(pointer:coarse)]:hidden">
        Haven&apos;t installed the extension yet?{' '}
        <a href={storeUrl('dashboard-empty')} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-brand-strong underline-offset-4 hover:underline">
          Add it to Chrome <ArrowUpRightIcon size={12} aria-hidden />
        </a>{' '}
        and let&apos;s get applying.
      </p>
    </div>
  )
}
