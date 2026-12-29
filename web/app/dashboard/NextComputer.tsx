'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { EnvelopeSimpleIcon, WarningCircleIcon, XIcon } from '@phosphor-icons/react'
import { Ambient } from '@/components/landing/Ambient'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { SendScene } from '@/components/site/ComputerScene'
import { emailInstallLink, HIDE_NEXT_COMPUTER, type InstallLinkReply } from '@/lib/install-link'
import { cn } from '@/lib/utils'

const noChanges = () => () => {}

export function NextComputer({ email, emailed: alreadyEmailed, account }: { email: string; emailed: boolean; account: string }) {
  const [state, setState] = useState<'checking' | 'ready' | 'sending' | 'resent'>(alreadyEmailed ? 'ready' : 'checking')
  const [{ emailed, left, error }, setReply] = useState<InstallLinkReply>({ emailed: alreadyEmailed })
  const [hide, setHide] = useState<'no' | 'folding' | 'gone'>('no')
  // A cached copy of the dashboard still renders the card after Hide, so the cookie decides (#659).
  const hidden = useSyncExternalStore(noChanges, () => document.cookie.split('; ').includes(`${HIDE_NEXT_COMPUTER}=${account}`), () => false)

  useEffect(() => {
    if (hidden || alreadyEmailed || !window.matchMedia('(pointer: coarse)').matches) return
    void emailInstallLink(false).then((reply) => {
      setReply(reply)
      setState('ready')
    })
  }, [hidden, alreadyEmailed])

  async function send() {
    setState('sending')
    const reply = await emailInstallLink(true)
    setReply({ ...reply, emailed: emailed || reply.emailed })
    setState(reply.error ? 'ready' : 'resent')
  }

  function fold() {
    document.cookie = `${HIDE_NEXT_COMPUTER}=${account}; path=/dashboard; max-age=31536000; samesite=lax`
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setHide('gone')
    setHide('folding')
    setTimeout(() => setHide('gone'), 450)
  }

  if (hide === 'gone' || (hide === 'no' && hidden)) return null
  return (
    // The negative margin takes back the dashboard's gap-8 as the card folds, so nothing jumps when it unmounts (#610).
    <div
      className={cn('hidden grid-rows-[1fr] transition-[grid-template-rows,margin-bottom] delay-100 duration-300 ease-[cubic-bezier(0.2,0.7,0.2,1)] max-sm:-mx-2 [@media(pointer:coarse)]:grid', hide === 'folding' && 'pointer-events-none -mb-8 grid-rows-[0fr]')}
    >
      <div className="min-h-0 overflow-hidden">
        <div className={cn('relative isolate origin-top overflow-hidden rounded-[28px] bg-night pb-6 transition-[opacity,transform] duration-200 ease-out', hide === 'folding' && 'scale-[0.97] opacity-0')}>
          <Ambient glows={[{ right: -160, bottom: -240, size: 640, tone: 'night' }, { left: -260, top: -300, size: 680, tone: 'night' }]} />
          <section aria-labelledby="next-computer" className="relative flex flex-col gap-4 px-5 pb-2 pt-5 sm:px-8">
            <button type="button" onClick={fold} className="absolute right-3 top-3 z-10 inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[13px] font-medium text-on-night-2 transition-colors hover:bg-night-2 hover:text-on-night focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <XIcon size={14} aria-hidden />Hide
            </button>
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
            {error && <p role="alert" className="flex items-start gap-2.5 rounded-[14px] border border-destructive/30 bg-[hsl(17_88%_96%)] px-3.5 py-3 text-[15px] font-medium leading-snug text-destructive"><WarningCircleIcon size={20} weight="fill" aria-hidden className="shrink-0" />{error}</p>}
            {state !== 'checking' && (
              <Button size="lg" variant={emailed ? 'outline' : 'default'} className="w-full" onClick={send} disabled={state === 'sending' || left === 0}>
                {state === 'sending' ? <><Spinner />Sending</> : <><EnvelopeSimpleIcon size={20} aria-hidden />{emailed ? 'Send it again' : 'Email me the link'}</>}
              </Button>
            )}
            <p className="text-[14px] leading-[1.5] text-on-night-2">Or go to <strong className="font-medium text-on-night">cover-me.dev/install</strong> on your computer.</p>
          </section>
        </div>
      </div>
    </div>
  )
}
