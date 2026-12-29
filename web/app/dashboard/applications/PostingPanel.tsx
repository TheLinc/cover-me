'use client'

import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { GONE, loadPosting } from '@/lib/application-actions'
import { LocalDate } from '../LocalDate'

export function PostingPanel({ id, savedAt, className, onGone }: {
  id: string
  savedAt: string
  className: string
  onGone: () => void
}) {
  const [text, setText] = useState<string | null>(null)
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle')
  const load = useCallback(() => {
    setState('loading')
    loadPosting(id).then(setText, (e) => {
      if (e instanceof Error && e.message === GONE) onGone()
      else setState('error')
    })
  }, [id, onGone])
  useEffect(() => { if (state === 'idle') load() }, [state, load])

  return (
    <article className={className}>
      <p className="text-[12.5px] text-subtle">
        Saved <LocalDate iso={savedAt} options={{ month: 'short', day: 'numeric', year: 'numeric' }} />
      </p>
      <p className="mt-1 text-[13px] text-ink-2">The live posting may have changed or been taken down.</p>
      <div aria-live="polite" className="empty:hidden">
        {text === null && state === 'error' && (
          <p className="mt-4 text-[13px] text-ink-2">
            Couldn&apos;t load the posting.{' '}
            <Button variant="link" size="sm" className="h-auto p-0 text-[13px]" onClick={load}>Try again</Button>
          </p>
        )}
        {text === null && state !== 'error' && <p className="mt-4 flex items-center gap-2 text-[13px] text-ink-2"><Spinner className="size-3.5" />Loading</p>}
      </div>
      {text !== null && <pre className="mt-4 whitespace-pre-wrap break-words font-sans text-[13.5px] leading-[1.65] text-ink">{text}</pre>}
    </article>
  )
}
