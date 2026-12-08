// Steps come only from stages the stream reports, never a timer's guess (#19).
export type StepState = 'done' | 'active' | 'todo'
// thought: the model's planning line, kept out of the live region since it changes every sentence (#92).
export interface Step { label: string; state: StepState; detail?: string; thought?: true }

function mark(labels: string[], active: number, detail?: string): Step[] {
  return labels.map((label, i) => ({
    label,
    state: i < active ? 'done' : i === active ? 'active' : 'todo',
    ...(i === active && detail ? { detail } : {}),
  }))
}

const LETTER_STEPS = ['Read the posting', 'Write the letter', 'Check it against your resume']

// The progress each letter step reports when it starts; the write step's thinking
// replaces its '' with "Planning: …" lines. The fix runs only after a check that found
// something, so it is the check's detail rather than a step that may never come (#519).
export const LETTER_PROGRESS = { write: '', check: 'Checking', fix: 'Fixing' } as const

export function letterSteps(progress: string, hasJob: boolean): Step[] {
  if (!hasJob) return mark(LETTER_STEPS, 0)
  if (progress === LETTER_PROGRESS.fix) return mark(LETTER_STEPS, 2, 'Fixing what it found')
  if (progress === LETTER_PROGRESS.check) return mark(LETTER_STEPS, 2)
  if (progress.startsWith('Planning: ')) {
    return mark(LETTER_STEPS, 1).map((s, i) => (i === 1 ? { ...s, detail: progress.slice('Planning: '.length), thought: true } : s))
  }
  return mark(LETTER_STEPS, 1)
}

const TAILOR_STEPS = ['Read the posting', 'Plan the changes', 'Rewrite your resume', 'Check and score']

// Four steps so none flashes by; "Planning: …" is checked first because it is free text (#25, #92).
export function tailorSteps(progress: string, hasJob: boolean, includeSummary: boolean): Step[] {
  if (!hasJob) return mark(TAILOR_STEPS, 0)
  if (progress.startsWith('Planning: ')) {
    return mark(TAILOR_STEPS, 1).map((s, i) => (i === 1 ? { ...s, detail: progress.slice('Planning: '.length), thought: true } : s))
  }
  if (/Scoring/.test(progress)) return mark(TAILOR_STEPS, 3)
  if (/skills/i.test(progress)) return mark(TAILOR_STEPS, 2, 'Skills')
  if (/projects/i.test(progress)) return mark(TAILOR_STEPS, 2, 'Projects')
  if (/Rewriting experience/.test(progress)) {
    const role = progress.match(/\((\d+) of (\d+)\)/)
    return mark(TAILOR_STEPS, 2, role ? `Experience, ${role[1]} of ${role[2]}` : 'Experience')
  }
  // The model writes an empty summary even when it is off, so its label can't name one (#25).
  if (/summary/i.test(progress)) return mark(TAILOR_STEPS, 2, includeSummary ? 'Summary' : undefined)
  if (/Reading your resume/.test(progress)) return mark(TAILOR_STEPS, 1, 'Reading your resume first')
  return mark(TAILOR_STEPS, 1)
}
