'use client'

import { useEffect, useState } from 'react'
import { DesktopIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { emailInstallLink, type InstallLinkReply } from '@/lib/install-link'

export function NextComputer({ email, emailed: alreadyEmailed }: { email: string; emailed: boolean }) {
  const [state, setState] = useState<'checking' | 'ready' | 'sending' | 'resent'>(alreadyEmailed ? 'ready' : 'checking')
  const [{ emailed, left, error }, setReply] = useState<InstallLinkReply>({ emailed: alreadyEmailed })

  useEffect(() => {
    if (alreadyEmailed || !window.matchMedia('(pointer: coarse)').matches) return
    void emailInstallLink(false).then((reply) => {
      setReply(reply)
      setState('ready')
    })
  }, [alreadyEmailed])

  async function send() {
    setState('sending')
    const reply = await emailInstallLink(true)
    setReply({ ...reply, emailed: emailed || reply.emailed })
    setState(reply.error ? 'ready' : 'resent')
  }

  return (
    <section aria-labelledby="next-computer" className="flex flex-col items-start gap-3 rounded-[20px] border border-brand-tint bg-brand-tint px-6 py-5 [@media(pointer:fine)]:hidden">
      <h2 id="next-computer" className="flex items-center gap-2 text-[20px] font-semibold tracking-[-0.02em] text-ink">
        <DesktopIcon size={20} aria-hidden className="shrink-0 text-brand-strong" />
        Next: your computer
      </h2>
      <p role="status" className="text-[15px] leading-[1.55] text-ink [overflow-wrap:anywhere]">
        {state === 'checking' ? 'Sending your install link…' : emailed ? (
          <>We emailed the install link to <strong className="font-semibold">{email}</strong>. Open it on your computer to add Cover Me to Chrome.{state === 'resent' && ' We just sent it again. Check your spam folder if you don’t see it.'}</>
        ) : (
          <>Cover Me runs in Chrome on a computer. We can email the install link to <strong className="font-semibold">{email}</strong>.</>
        )}
      </p>
      {error && <p role="alert" className="text-[14px] leading-snug text-destructive">{error}</p>}
      {state !== 'checking' && (
        <Button size="lg" variant={emailed ? 'outline' : 'default'} className="w-full" onClick={send} disabled={state === 'sending' || left === 0}>
          {state === 'sending' ? <><Spinner />Sending</> : emailed ? 'Send it again' : 'Email me the link'}
        </Button>
      )}
      <p className="text-[13.5px] leading-[1.5] text-ink-2">Or go to <strong className="font-medium text-ink">cover-me.dev/install</strong> on your computer.</p>
    </section>
  )
}
