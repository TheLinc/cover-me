'use client'

import { useRef, useState } from 'react'
import Image from 'next/image'
import { PlayIcon } from '@phosphor-icons/react/dist/ssr'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Eyebrow } from '@/components/site/Eyebrow'

// The posters are served by this site so nothing loads from YouTube until someone
// presses play, which is what /privacy says under Third-Party Services (#575).
const VIDEOS = [
  { id: 'jDhQBYSeUUI', title: 'Keep your own Word design', length: '1:06', poster: '/videos/word-design.webp',
    blurb: 'Upload a Word resume, tailor it to the posting, and download it with your own fonts and layout.' },
  { id: 'MItJZ1EA6ZU', title: 'Do several jobs at once', length: '0:51', poster: '/videos/several-jobs.webp',
    blurb: 'Start two resumes and two cover letters in four tabs, then open each one when it’s ready.' },
  { id: '4aflQ9h_9Qo', title: 'Letters and written questions', length: '0:50', poster: '/videos/cover-letter.webp',
    blurb: 'Get a cover letter for the job, paste it into the form, then answer a written question with a right-click.' },
  { id: 'nXOF-v97SNw', title: 'Edit it before you send', length: '0:51', poster: '/videos/editor.webp',
    blurb: 'In the Cover Me layout, change any line, move or remove a section, and see the PDF update beside it.' },
  { id: '-lSmJUmcg8U', title: 'Add a skill you really have', length: '0:47', poster: '/videos/missing-skill.webp',
    blurb: 'Write what’s missing in one line. Cover Me works it into the right bullets.' },
]

const embed = (id: string) => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`

export function RealRecordings() {
  const [open, setOpen] = useState<string | null>(null)
  const card = useRef<HTMLButtonElement>(null)
  const current = VIDEOS.find((v) => v.id === open)
  return (
    <section id="recordings" className="container py-24 max-md:py-16">
      <div className="flex items-end justify-between gap-10 max-lg:flex-col max-lg:items-start">
        <div className="flex flex-col gap-4">
          <Eyebrow>Real recordings</Eyebrow>
          <h2 className="max-w-[620px] text-[clamp(30px,3.4vw,44px)] leading-[1.05]">See it on a real job posting</h2>
        </div>
        <p className="max-w-[380px] text-[16px] leading-[1.55] text-ink-2">
          The real extension on live postings, with a made-up candidate. It plays a little faster than real life, and waiting is sped up more.
        </p>
      </div>
      <div className="mt-10 grid gap-x-6 gap-y-10 md:grid-cols-6">
        {VIDEOS.map((v) => (
          <button key={v.id} type="button" onClick={(e) => { card.current = e.currentTarget; setOpen(v.id) }} className="group flex flex-col gap-3 text-left md:col-span-2 md:[&:nth-child(-n+2)]:col-span-3">
            <span className="relative block overflow-hidden rounded-[18px] bg-panel shadow-[0_20px_50px_-24px_rgba(30,27,75,0.35)]">
              <Image src={v.poster} alt="" width={960} height={540} className="aspect-video w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]" />
              <span className="absolute bottom-3 right-3 flex items-center gap-2 rounded-full bg-white/95 px-4 py-2.5 font-mono text-[13px] text-brand-strong shadow-lg transition-transform group-hover:scale-105">
                <PlayIcon size={16} weight="fill" />
                <span className="sr-only">Play video,</span>
                {v.length}
              </span>
            </span>
            <span className="flex flex-col gap-1">
              <span className="text-[17px] font-medium tracking-[-0.01em] text-ink group-hover:text-brand-strong">{v.title}</span>
              <span className="text-[14px] leading-[1.5] text-ink-2">{v.blurb}</span>
            </span>
          </button>
        ))}
      </div>

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus() }} onCloseAutoFocus={(e) => { e.preventDefault(); card.current?.focus() }} className="max-w-[min(1100px,94vw,calc((100dvh-8rem)*16/9))] gap-4 focus:outline-none p-4 pt-12 sm:p-5 sm:pt-12 lg:pt-5">
          <DialogTitle className="sr-only">{current?.title ?? 'Cover Me video'}</DialogTitle>
          <DialogDescription className="sr-only">{current?.blurb}</DialogDescription>
          <Tabs value={open ?? undefined} onValueChange={setOpen} className="max-lg:hidden">
            <TabsList className="h-auto flex-wrap justify-start gap-1 pr-10">
              {VIDEOS.map((v) => (
                <TabsTrigger key={v.id} value={v.id} className="text-[13px]">{v.title}</TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          {current && (
            <div className="aspect-video w-full overflow-hidden rounded-[12px] bg-ink">
              <iframe
                key={current.id}
                src={embed(current.id)}
                title={current.title}
                className="size-full"
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  )
}
