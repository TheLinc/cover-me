import Image from 'next/image'
import Link from 'next/link'
import { SUPPORTED_SITES } from '@/lib/boards'

export function Board({ name, logo, href }: (typeof SUPPORTED_SITES)[number]) {
  const body = (
    <>
      <Image src={logo} width={20} height={20} alt="" className="rounded-[5px] object-contain opacity-70 grayscale transition group-hover:opacity-100 group-hover:grayscale-0" />
      {name}
    </>
  )
  const cls = 'group flex items-center gap-2 whitespace-nowrap text-[15px] font-semibold tracking-[-0.01em] text-ink-2'
  return href ? <Link href={href} className={cls}>{body}</Link> : <span className={cls}>{body}</span>
}

// No marquee, so a visitor sees every site at once with LinkedIn and Indeed first (#154).
export function BoardsStrip() {
  return (
    <section aria-label="Supported job sites" className="container py-6">
      <div className="soft-card flex flex-col gap-4 px-8 py-6 max-md:px-5">
        <p className="text-[14px] text-subtle">
          Reads postings on these sites. Anywhere else, <span className="font-medium text-ink">paste it in</span>.
        </p>
        <div className="grid grid-cols-4 gap-x-6 gap-y-3 max-sm:grid-cols-2 lg:flex lg:justify-between">
          {SUPPORTED_SITES.filter((b) => b.onHomepage !== false).map((b) => <Board key={b.name} {...b} />)}
        </div>
        <Link href="/for" className="self-start text-[14px] font-medium text-brand-strong underline underline-offset-2 hover:text-brand-deep">See all supported job sites</Link>
      </div>
    </section>
  )
}
