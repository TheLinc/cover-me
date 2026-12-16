'use client'

import { useEffect, useState } from 'react'
import { WarningCircleIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { SendScene } from '@/components/site/ComputerScene'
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
    <section aria-labelledby="next-computer" className="hidden flex-col gap-4 px-5 pb-2 pt-5 sm:px-8 [@media(pointer:coarse)]:flex">
      <div className="mx-auto w-full max-w-[400px]">
        <SendScene sent={!!emailed && !error && state !== 'sending'} />
      </div>
      <h2 id="next-computer" className="mt-2 text-[32px] leading-[1.05] tracking-[-0.035em] text-on-night">Next: your computer</h2>
      <p role="status" className="text-[16px] leading-[1.55] text-on-night-2 [overflow-wrap:anywhere]">
        {state === 'checking' ? 'Sending your install link…' : emailed ? (
          <>We emailed the install link to <strong className="font-semibold text-on-night">{email}</strong>. Open it on your computer to add Cover Me to Chrome.{state === 'resent' && ' We just sent it. Check your spam folder if you don’t see it.'}</>
        ) : (
          <>Cover Me runs in Chrome on a computer. We can email the install link to <strong className="font-semibold text-on-night">{email}</strong>.</>
        )}
      </p>
      {error && <p role="alert" className="flex gap-2 text-[15px] font-medium leading-snug text-on-night"><WarningCircleIcon size={20} aria-hidden className="shrink-0" />{error}</p>}
      {state !== 'checking' && (
        <Button size="lg" variant={emailed ? 'outline' : 'default'} className="w-full" onClick={send} disabled={state === 'sending' || left === 0}>
          {state === 'sending' ? <><Spinner />Sending</> : emailed ? 'Send it again' : 'Email me the link'}
        </Button>
      )}
      <p className="text-[14px] leading-[1.5] text-on-night-2">Or go to <strong className="font-medium text-on-night">cover-me.dev/install</strong> on your computer.</p>
    </section>
  )
}
