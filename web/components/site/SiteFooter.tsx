import Image from 'next/image'
import Link from 'next/link'
import { InstagramLogoIcon, LinkedinLogoIcon, TiktokLogoIcon, YoutubeLogoIcon } from '@phosphor-icons/react/dist/ssr'
import { SOCIAL } from '@/lib/structured-data'
import { storeUrl } from '@/lib/utils'

type FooterLink = { label: string; href: string; external?: boolean }

const COLUMNS: { title: string; links: FooterLink[] }[] = [
  {
    title: 'Product',
    links: [
      { label: 'Chrome extension', href: '/chrome-extension' },
      { label: 'How it works', href: '/#how-it-works' },
      { label: 'ATS score', href: '/#ats-score' },
      { label: 'Application questions', href: '/#answers' },
      { label: 'ATS resume checker', href: '/ats-checker' },
      { label: 'Pricing', href: '/#pricing' },
      { label: 'Install', href: storeUrl('footer'), external: true },
    ],
  },
  {
    title: 'Guides',
    links: [
      { label: 'What is an ATS score?', href: '/guides/what-is-an-ats-score' },
      { label: 'ChatGPT resume prompts', href: '/guides/chatgpt-resume-prompts' },
      { label: 'Tailor your resume', href: '/guides/tailor-resume-to-job-description' },
      { label: 'Resume keywords by job', href: '/resume-keywords' },
      { label: 'All guides', href: '/guides' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'About', href: '/about' },
      { label: 'Roadmap', href: '/roadmap' },
      { label: 'Changelog', href: '/changelog' },
      { label: 'GitHub', href: 'https://github.com/TheLinc/cover-me', external: true },
      { label: 'Support', href: '/support' },
      { label: 'Privacy', href: '/privacy' },
      { label: 'Terms', href: '/terms' },
    ],
  },
  {
    title: 'Account',
    links: [
      { label: 'Sign in', href: '/auth' },
      { label: 'Upgrade to Pro', href: '/auth?plan=pro' },
      { label: 'Dashboard', href: '/dashboard' },
    ],
  },
]

const SOCIAL_LINKS = [
  { label: 'Cover Me on YouTube', href: SOCIAL.youtube, Icon: YoutubeLogoIcon },
  { label: 'Cover Me on TikTok', href: SOCIAL.tiktok, Icon: TiktokLogoIcon },
  { label: 'Cover Me on Instagram', href: SOCIAL.instagram, Icon: InstagramLogoIcon },
  { label: 'Cover Me on LinkedIn', href: SOCIAL.linkedin, Icon: LinkedinLogoIcon },
]

const LINK = 'text-[14px] text-[#D8D5E6] transition-colors hover:text-white'

export function SiteFooter() {
  return (
    <footer className="mt-20 overflow-hidden bg-night text-[var(--on-night-2)]">
      <div className="container grid gap-10 pb-10 pt-16 md:grid-cols-[1.2fr_repeat(4,minmax(0,1fr))]">
        <div className="flex flex-col gap-3">
          <Link href="/" className="flex items-center gap-2.5">
            <Image src="/logo.png" width={28} height={28} alt="" className="rounded-[8px]" />
            <span className="text-[18px] font-semibold tracking-[-0.02em] text-white">Cover Me</span>
          </Link>
          <p className="max-w-[240px] text-[14px] leading-[1.55]">Tailored resumes and cover letters for every job you apply to.</p>
          <ul className="-ml-2.5 flex">
            {SOCIAL_LINKS.map(({ label, href, Icon }) => (
              <li key={label}>
                <a href={href} target="_blank" rel="me noreferrer" aria-label={label} title={label} className="flex size-11 items-center justify-center text-[#D8D5E6] transition-colors hover:text-white">
                  <Icon size={24} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </div>
        {COLUMNS.map((c) => (
          <div key={c.title} className="flex flex-col gap-3">
            <span className="text-[12px] text-[var(--on-night-2)]">{c.title}</span>
            {c.links.map((l) =>
              l.external ? (
                <a key={l.label} href={l.href} target="_blank" rel="noreferrer" className={LINK}>{l.label}</a>
              ) : (
                <Link key={l.label} href={l.href} className={LINK}>{l.label}</Link>
              ),
            )}
          </div>
        ))}
      </div>
      <div className="container flex justify-between gap-4 border-t border-white/10 py-6 text-[13px] max-sm:flex-col">
        <span>© {new Date().getFullYear()} Cover Me · MIT License</span>
        <span>Built in Canada</span>
      </div>
      <div
        aria-hidden="true"
        className="select-none whitespace-nowrap text-center text-[min(22vw,300px)] font-semibold leading-[0.78] tracking-[-0.06em] text-night-2"
      >
        Cover Me
      </div>
    </footer>
  )
}
