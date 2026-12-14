'use client'

import { ExtensionPanel, ProgressStep } from './ExtensionPanel'
import { FitScale } from './FitScale'
import { useCountUp } from './useCountUp'
import { BrowserFrame, EXAMPLE, LetterDoc, Line, ResumeDoc } from './visuals'

// Replays a real 30 s run in a few seconds, and the caption tells visitors it's sped up (#575).
const RUN_SECONDS = 28
const STEPS = [
  { at: 0, label: 'Read the posting' },
  { at: 3, label: 'Plan the changes' },
  { at: 7, label: 'Rewrite your resume' },
  { at: 23, label: 'Check and score' },
]

function rewriteDetail(t: number) {
  if (t < 10) return 'Summary'
  if (t < 20) return `Experience, ${Math.min(3, 1 + Math.floor((t - 10) / 3.4))} of 3`
  return 'Skills'
}

function stepState(i: number, t: number) {
  const next = STEPS[i + 1]?.at ?? RUN_SECONDS
  if (t >= next) return 'done'
  if (t >= STEPS[i].at) return 'active'
  return 'todo'
}

function Run() {
  const [ref, value] = useCountUp<HTMLDivElement>(RUN_SECONDS, { duration: 5200 })
  const t = Number(value)
  const done = t >= RUN_SECONDS
  return (
    <div ref={ref} className="relative h-full w-full">
      <LetterDoc className="absolute left-0 top-6 w-[250px] -rotate-[7deg] opacity-95" />
      <ResumeDoc className="absolute right-0 top-0 w-[270px] rotate-[6deg]" />
      <BrowserFrame
        url="job-boards.greenhouse.io/harborpine/jobs/4821"
        side={
          <ExtensionPanel status={done ? `Done in 0:${RUN_SECONDS}` : 'Tailoring…'} className="w-[270px]">
            <div className="flex flex-col gap-3 px-4 py-4">
              <div className="flex items-baseline justify-between">
                <span className="text-[12px] text-ext-muted">{done ? 'Resume tailored' : 'Tailoring your resume'}</span>
                <span className="font-mono text-[15px] tabular-nums">0:{String(Math.round(t)).padStart(2, '0')}</span>
              </div>
              <div className="h-1.5 rounded-full bg-ext-elevated">
                <div className="h-1.5 rounded-full bg-brand" style={{ width: `${(t / RUN_SECONDS) * 100}%` }} />
              </div>
              <ul className="flex flex-col gap-2">
                {STEPS.map((s, i) => {
                  const state = stepState(i, t)
                  return (
                    <ProgressStep key={s.label} state={state}>
                      {s.label}
                      {s.label === 'Rewrite your resume' && state === 'active' && (
                        <span className="ml-1.5 font-normal text-ext-muted">{rewriteDetail(t)}</span>
                      )}
                    </ProgressStep>
                  )
                })}
              </ul>
              <div className="flex items-center justify-between rounded-[10px] bg-ext-elevated px-3 py-2 text-[12px]">
                <span className="text-ext-muted">ATS match</span>
                <span className={done ? 'font-semibold text-ext-text' : 'text-ext-muted'}>
                  {done ? `${EXAMPLE.score}%` : 'Scoring…'}
                </span>
              </div>
            </div>
          </ExtensionPanel>
        }
        className="absolute inset-x-0 bottom-0 h-[380px]"
      >
        <div className="flex flex-col gap-3 p-5 pr-[290px] opacity-50">
          <Line w="60%" className="h-[12px]" />
          <Line w="90%" className="mt-3" />
          <Line w="80%" />
          <Line w="86%" />
        </div>
      </BrowserFrame>
    </div>
  )
}

export function TailorRun() {
  return (
    <div className="flex flex-col items-center gap-3">
      <div inert aria-hidden="true" className="w-full">
        <FitScale width={480} height={540}>
          <Run />
        </FitScale>
      </div>
      <p className="text-balance text-center font-mono text-[11px] text-subtle">Shown sped up. A real run takes about 30 seconds.</p>
    </div>
  )
}
