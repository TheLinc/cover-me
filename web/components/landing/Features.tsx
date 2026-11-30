'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import {
  ArrowRightIcon,
  ArrowsDownUpIcon,
  ArrowsInLineVerticalIcon,
  GearSixIcon,
  KanbanIcon,
  LayoutIcon,
  ScissorsIcon,
  XIcon,
} from '@phosphor-icons/react/dist/ssr'
import type { Icon } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'
import { PLAN_LIMITS as L } from '@/lib/limits'
import { Badge } from '@/components/ui/badge'
import { Eyebrow } from '@/components/site/Eyebrow'
import { Ambient } from './Ambient'
import { ScoreRing } from './ScoreRing'
import { EXAMPLE, Hl, Label, LetterDoc, Line, SCORE } from './visuals'

function usePlayOnView<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [on, setOn] = useState(true)
  useEffect(() => {
    const el = ref.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    setOn(false)
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        io.disconnect()
        setOn(true)
      },
      { rootMargin: '0px 0px -30% 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return [ref, on] as const
}

const EASE = 'ease-[cubic-bezier(0.22,1,0.36,1)]'

const PAGE_LINES = ['50%', '92%', '84%', '90%', '70%', '88%', '94%', '60%', '86%', '78%']

const MASTER_PICKED = [1, 4, 6, 9]

function MasterVisual({ on }: { on: boolean }) {
  return (
    <div className="absolute inset-x-6 bottom-0 top-2 flex items-end justify-center gap-6 max-sm:inset-x-4 max-sm:gap-3">
      <div className="flex h-full w-[46%] max-w-[300px] flex-col gap-2 rounded-t-[14px] bg-white/10 p-5 max-sm:p-3.5">
        <div className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-white/70">Master resume · 4 pages</div>
        {Array.from({ length: 11 }, (_, i) => (
          <div
            key={i}
            style={{ width: PAGE_LINES[i % PAGE_LINES.length], transitionDelay: on && MASTER_PICKED.includes(i) ? `${MASTER_PICKED.indexOf(i) * 220}ms` : '0ms' }}
            className={cn(
              'h-[7px] shrink-0 rounded-full transition-colors duration-500',
              on && MASTER_PICKED.includes(i) ? 'bg-white' : 'bg-white/25',
            )}
          />
        ))}
      </div>
      <div className="flex h-[78%] w-[46%] max-w-[300px] flex-col gap-2.5 rounded-t-[14px] bg-white p-5 shadow-[0_24px_60px_-24px_rgba(30,27,75,0.5)] max-sm:p-3.5">
        <Label>Tailored for {EXAMPLE.company}</Label>
        <div className="text-[14px] font-semibold text-ink">{EXAMPLE.candidate}</div>
        {MASTER_PICKED.map((_, i) => (
          <div
            key={i}
            style={{ transitionDelay: on ? `${900 + i * 220}ms` : '0ms' }}
            className={cn('transition-[opacity,transform] duration-500', EASE, on ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0')}
          >
            <Line w={['92%', '80%', '88%', '70%'][i]} className="bg-brand-tint" />
          </div>
        ))}
      </div>
    </div>
  )
}

function TailorVisual({ on }: { on: boolean }) {
  const [before, k, after] = EXAMPLE.bullets[0].after
  return (
    <div className="flex h-full flex-col justify-center gap-2 p-4">
      <p className={cn('rounded-[10px] bg-white px-3 py-2 text-[12px] leading-[1.45] text-subtle decoration-gap transition-[opacity,text-decoration-color] duration-500', on ? 'line-through opacity-60' : 'decoration-transparent')}>
        {EXAMPLE.bullets[0].before}
      </p>
      <p
        style={{ transitionDelay: on ? '500ms' : '0ms' }}
        className={cn('rounded-[10px] bg-white px-3 py-2 text-[12px] leading-[1.45] text-body shadow-[0_0_0_2px_var(--brand)] transition-[opacity,transform] duration-500', EASE, on ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0')}
      >
        {before}<Hl>{k}</Hl>{after}
      </p>
    </div>
  )
}

function ScoreVisual() {
  return (
    <div className="flex h-full items-center justify-center gap-6 bg-ext-bg p-4">
      <ScoreRing to={SCORE} size={112} />
      <div>
        <div className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-ext-muted">The posting also mentions</div>
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {EXAMPLE.gaps.map((k) => <li key={k} className="rounded-full bg-ext-elevated px-2.5 py-0.5 text-[11.5px] text-ext-text-2">{k}</li>)}
        </ul>
      </div>
    </div>
  )
}

// Real output of the answer prompt on Sonnet 5.5, 2026-11-17 (#242). Regenerate it if the
// prompt changes how answers read.
const QUESTION = 'Why do you want to work here?'
const ANSWER =
  'I want to bring the email and paid social work I do on B2B software at Brightline to a scheduling product for independent clinics, and to lead the team that runs it. At Brightline I rebuilt the email nurture program into three tracks by customer segment and moved social spend to the two channels that converted best, with no added budget. Deciding which message reaches which customer and where the money goes is the work I want more of, and this role puts those decisions with me.'

type AnswerPhase = 'menu' | 'writing' | 'done'
const CHANGES = ['Shorter', 'More specific', 'Another example']
const MAX = 1000

function AnswersVisual({ on }: { on: boolean }) {
  const [phase, setPhase] = useState<AnswerPhase>('done')
  const rewound = useRef(false)
  useEffect(() => {
    if (!on) {
      rewound.current = true
      setPhase('menu')
      return
    }
    if (!rewound.current) return
    const timers = [window.setTimeout(() => setPhase('writing'), 700), window.setTimeout(() => setPhase('done'), 2600)]
    return () => timers.forEach(clearTimeout)
  }, [on])

  return (
    <div className="h-full p-4">
      <div className="w-full max-w-[560px] rounded-[14px] bg-white p-4 pb-[218px] max-sm:pb-[250px]">
        <div className="relative">
          <span className="text-[12px] font-medium text-ink-2">{QUESTION}</span>
          <div className={cn('mt-1.5 h-[106px] overflow-hidden rounded-[8px] border px-3 py-2 text-[12px] leading-[1.5] text-body transition-colors duration-300 max-sm:h-[178px]', phase === 'menu' ? 'border-brand' : 'border-line')}>
            <span className={cn('block h-full transition-[clip-path] duration-[1200ms] ease-linear [mask-image:linear-gradient(to_bottom,black_70%,transparent)]', phase === 'done' ? '[clip-path:inset(0)]' : '[clip-path:inset(0_0_100%_0)]')}>
              {ANSWER}
            </span>
          </div>
          <div
            className={cn(
              'absolute left-[38%] top-[46px] z-20 w-[220px] rounded-[8px] border border-line bg-white py-1.5 text-[12.5px] text-ink shadow-[0_8px_28px_-6px_rgba(30,27,75,0.3)] transition-opacity duration-200 max-sm:left-[14%]',
              phase === 'menu' ? 'opacity-100' : 'opacity-0',
            )}
          >
            {['Cut', 'Copy', 'Paste'].map((p) => <div key={p} className="px-3.5 py-[4px]">{p}</div>)}
            <div className="my-1 border-t border-line" />
            <div className="flex items-center gap-2 bg-brand-tint px-3.5 py-[5px]">
              <Image src="/logo.png" width={14} height={14} alt="" className="rounded-[3px]" />
              Cover Me: write an answer
            </div>
          </div>
          {phase !== 'menu' && <AnswerStatus working={phase === 'writing'} />}
        </div>
      </div>
    </div>
  )
}

function AnswerStatus({ working }: { working: boolean }) {
  return (
    <div
      key={working ? 'working' : 'done'}
      className="absolute left-0 top-[calc(100%+6px)] z-10 w-[min(340px,100%)] animate-[fadeUp_.3s_ease] overflow-hidden rounded-[12px] border border-ext-border bg-ext-bg px-3.5 pb-3.5 pt-3 text-[12.5px] leading-[1.45] text-ext-text shadow-[0_1px_2px_rgba(21,19,43,.35),0_12px_32px_rgba(21,19,43,.32)]"
    >
      <div className="flex items-start gap-2.5">
        <Image src="/logo.png" width={18} height={18} alt="" className="mt-px shrink-0 rounded-[5px]" />
        <p className="flex-1 font-semibold">
          {working ? 'Writing your answer…' : 'Answer added'}
          {!working && <span className="ml-1.5 text-[11.5px] font-normal text-ext-muted">Ctrl+Z to undo</span>}
        </p>
        <XIcon size={12} className="mt-1 shrink-0 text-ext-muted" />
      </div>
      {!working && <p className="ml-[28px] mt-1.5 text-ext-text-2">{L.answer_starter - 1} of your first {L.answer_starter} free answers left.</p>}
      <div className="ml-[28px] mt-2.5 border-t border-ext-elevated pt-2.5">
        <p className="line-clamp-3">&ldquo;{QUESTION}&rdquo;</p>
        <p className="mt-1 text-[11.5px] text-ext-muted">
          <span className="text-ext-soft">{EXAMPLE.role} · {EXAMPLE.company}</span> · {MAX.toLocaleString('en-US')} characters max
        </p>
      </div>
      {working ? (
        <span className="absolute inset-x-0 bottom-0 h-[3px] overflow-hidden bg-ext-border">
          <span className="answers-bar absolute inset-y-0 left-0 w-[45%] rounded-[3px] bg-gradient-to-r from-brand to-ext-soft" />
        </span>
      ) : (
        <>
          <div className="ml-[28px] mt-3 flex flex-wrap gap-1.5">
            {CHANGES.map((c) => (
              <span key={c} className="rounded-full border border-ext-border bg-ext-surface px-2.5 py-0.5 text-[11.5px] leading-[18px] text-ext-text-2">{c}</span>
            ))}
          </div>
          <div className="ml-[28px] mt-2 flex items-center rounded-[8px] border border-ext-border bg-ext-surface">
            <span className="flex-1 px-2 py-1.5 text-ext-muted">Ask for a change…</span>
            <ArrowRightIcon size={12} className="mr-2 text-ext-muted opacity-60" />
          </div>
        </>
      )}
    </div>
  )
}

type Tile = {
  title: string
  body: string
  visual: (on: boolean) => ReactNode
  lead?: boolean
  id?: string
  link?: { href: string; label: string }
}

const MASTER: Tile = {
  title: 'Upload everything you’ve done',
  body: 'Cover Me never makes up experience, so give it every role, project and skill you have. Turn on “Cut what doesn’t fit this job” and each copy keeps what that job needs.',
  visual: (on) => <MasterVisual on={on} />,
  lead: true,
  link: { href: '/guides/master-resume', label: 'How to build a master resume' },
}
const SCORE_TILE: Tile = {
  title: 'Scores the match',
  body: '0 to 100 for how much of the posting you cover, with the missing keywords named.',
  visual: () => <ScoreVisual />,
}
const TAILOR: Tile = {
  title: 'Tailors the resume',
  body: 'Rewrites your bullets, summary and skills in the posting’s words. Same jobs, same facts.',
  visual: (on) => <TailorVisual on={on} />,
}
const LETTER: Tile = {
  title: 'Writes the cover letter',
  body: 'Written from your resume, about this job. Edit it, then send.',
  visual: () => <LetterDoc className="absolute inset-x-6 top-4 -bottom-5" />,
}
const ANSWERS: Tile = {
  title: 'Answers application questions',
  body: 'Right-click a question box on the application. Cover Me writes an answer from your resume and the posting and types it in. You edit it and submit the form yourself. Desktop Chrome only.',
  visual: (on) => <AnswersVisual on={on} />,
  id: 'answers',
}

const MORE: { icon: Icon; title: string; body: string; option?: boolean }[] = [
  { icon: ScissorsIcon, title: 'Cut what doesn’t fit, or keep it all', body: 'Off by default. Turn it on to drop bullets and skills the posting never asks about.', option: true },
  { icon: ArrowsDownUpIcon, title: 'Puts the best bullets first', body: 'Bullets that match the posting move to the top of each role.' },
  { icon: ArrowsInLineVerticalIcon, title: 'One page, or full length', body: 'Off by default. Keeps up to 3 bullets per role and the top 10 skills. Cover Me template only.', option: true },
  { icon: LayoutIcon, title: 'An ATS-ready template, or your own design', body: 'Use the clean one-column Cover Me template as PDF or Word, or upload a Word file to keep your fonts and layout (beta).' },
  { icon: KanbanIcon, title: 'Tracks every application', body: 'With an account, every job you generate for lands on your dashboard board. Pro keeps the documents too.' },
]

function FeatureTile({ tile, half }: { tile: Tile; half?: boolean }) {
  const [ref, on] = usePlayOnView<HTMLElement>()
  return (
    <article
      ref={ref}
      id={tile.id}
      className={cn('flex scroll-mt-24 flex-col overflow-hidden rounded-[24px]', tile.lead ? 'bg-brand-strong text-white' : 'border border-line bg-surface shadow-[0_1px_2px_rgba(30,27,75,0.06),0_12px_32px_-16px_rgba(30,27,75,0.22)]')}
    >
      <div className="px-7 pt-7 max-sm:px-5 max-sm:pt-6">
        <h3 className={cn('text-[24px] font-medium tracking-[-0.02em]', tile.lead && 'text-[30px] text-white', 'leading-[1.1]')}>{tile.title}</h3>
        <p className={cn('mt-2.5 text-[15px] leading-[1.55]', tile.lead ? 'text-white/85' : 'text-ink-2')}>{tile.body}</p>
        {tile.link && (
          <Link href={tile.link.href} className={cn('mt-3 inline-flex items-center gap-1.5 text-[15px] font-medium underline underline-offset-2', tile.lead ? 'text-white hover:text-white/80' : 'text-brand-strong hover:text-brand-deep')}>
            {tile.link.label}
            <ArrowRightIcon size={14} aria-hidden="true" />
          </Link>
        )}
      </div>
      <div
        inert
        aria-hidden="true"
        className={cn(
          'relative mx-3 mb-3 mt-5 flex-1 overflow-hidden rounded-[18px]',
          half ? 'min-h-[120px]' : 'min-h-[200px]',
          tile.lead ? 'bg-white/10' : 'bg-panel',
        )}
      >
        {tile.visual(on)}
      </div>
    </article>
  )
}

export function Features() {
  return (
    <section id="features" className="container relative isolate scroll-mt-20 py-28 max-md:py-20">
      <Ambient
        glows={[{ left: -220, top: 40, size: 720, tone: 'brand' }]}
        dots={{ right: 0, top: 30, w: 340, h: 200 }}
      />
      <Eyebrow>Features</Eyebrow>
      <h2 className="mt-4 max-w-[700px] text-[clamp(34px,4vw,52px)] leading-[1.05]">One resume in, a tailored application for every job</h2>
      <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2">
        <FeatureTile tile={MASTER} />
        <FeatureTile tile={SCORE_TILE} />
        <div className="grid gap-5 md:grid-rows-2">
          <FeatureTile tile={TAILOR} half />
          <FeatureTile tile={LETTER} half />
        </div>
        <FeatureTile tile={ANSWERS} />
      </div>
      <ul className="mt-12 grid gap-x-10 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
        {MORE.map(({ icon: Icon, title, body, option }) => (
          <li key={title} className="flex gap-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-brand-tint text-brand-ink">
              <Icon size={20} />
            </span>
            <div>
              <h3 className="flex flex-wrap items-center gap-2 text-[17px] font-medium text-ink">
                {title}
                {option && (
                  <Badge variant="tint" className="gap-1 text-[11px]">
                    <GearSixIcon size={12} weight="bold" />
                    Option
                  </Badge>
                )}
              </h3>
              <p className="mt-1 text-[14.5px] leading-[1.5] text-ink-2">{body}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
