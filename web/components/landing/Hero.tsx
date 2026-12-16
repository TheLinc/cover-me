import Link from 'next/link'
import { CheckIcon, GoogleChromeLogoIcon } from '@phosphor-icons/react/dist/ssr'
import { Button, buttonVariants } from '@/components/ui/button'
import { PhoneSignUp } from '@/components/site/SendToComputer'
import { storeUrl } from '@/lib/utils'
import { PLAN_LIMITS as L } from '@/lib/limits'
import { Ambient } from './Ambient'
import { TailorScene } from './TailorScene'
import { EXAMPLE } from './visuals'

export function Hero() {
  return (
    <section className="container pb-10 pt-8">
      <div className="stage-grid relative isolate max-md:bg-none grid grid-cols-1 items-center gap-12 overflow-hidden rounded-[32px] px-12 py-12 max-lg:px-6 max-md:gap-10 max-md:px-4 max-md:py-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,500px)] xl:px-14">
        <Ambient glows={[{ right: -120, bottom: -260, size: 620, tone: 'warm' }]} />
        <div className="flex flex-col gap-6 max-xl:items-center max-xl:text-center max-md:gap-5">
          <h1 className="text-balance max-w-[640px] text-[clamp(34px,4.1vw,58px)] leading-[1.02] tracking-[-0.035em]">
            Tailor your resume to any job posting.
          </h1>
          <p className="max-w-[460px] text-[18px] leading-[1.5] text-ink-2 max-md:text-[16px]">
            One click on the posting. Cover Me rewrites your resume in its words, scores the match and writes the cover letter.
          </p>
          <p className="-mb-2 inline-flex items-center gap-1.5 text-[15px] font-medium text-ink max-[359px]:text-[13px] [@media(pointer:fine)]:hidden">
            <GoogleChromeLogoIcon size={18} aria-hidden="true" />
            Works on your computer, in Chrome
          </p>
          <div className="flex flex-wrap gap-3 max-xl:justify-center">
            <Button asChild size="lg" className="[@media(pointer:coarse)]:hidden">
              <a href={storeUrl('hero')} target="_blank" rel="noreferrer">
                <GoogleChromeLogoIcon size={18} />
                Add to Chrome, it&apos;s free
              </a>
            </Button>
            <PhoneSignUp placement="hero" className={buttonVariants({ size: 'lg', className: '[@media(pointer:fine)]:hidden' })}>
              Create a free account
            </PhoneSignUp>
            <Button asChild size="lg" variant="outline" className="max-[359px]:px-4 [@media(pointer:fine)]:hidden">
              <Link href="/ats-checker">Check my resume against a job</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="max-sm:hidden [@media(pointer:coarse)]:hidden">
              <a href="#how-it-works">See how it works</a>
            </Button>
          </div>
          <ul className="flex flex-wrap [@media(pointer:coarse)]:hidden items-center gap-x-4 gap-y-1 font-mono text-[11.5px] text-subtle max-xl:justify-center">
            {['Free, no credit card', `${L.free_starter} resumes or letters, then ${L.free_weekly} a week`, 'Never invents experience'].map((t) => (
              <li key={t} className="inline-flex items-center gap-1.5">
                <CheckIcon size={12} weight="bold" aria-hidden="true" />
                {t}
              </li>
            ))}
          </ul>
        </div>
        <div data-hero-stage className="mx-auto w-full max-w-[500px] pt-4">
          <p className="sr-only">
            Cover Me on a {EXAMPLE.company} {EXAMPLE.role} posting: the posting&apos;s requirements are written into the resume bullets, the
            ATS match is {EXAMPLE.score} with {EXAMPLE.gaps.join(', ')} missing, and the cover letter is ready.
          </p>
          <TailorScene job={EXAMPLE} />
        </div>
      </div>
    </section>
  )
}
