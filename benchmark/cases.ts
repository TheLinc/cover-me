import { INDUSTRY_CASES, toCase, type Spec } from '../extension/eval/industry-cases'
import type { EvalCase } from '../extension/eval/fixtures'
import { DEV_RESUMES } from './cases/dev-resumes'
import { OTHER_1 } from './cases/other-1'
import { OTHER_2 } from './cases/other-2'
import { PAYING_1 } from './cases/paying-1'
import { PAYING_2 } from './cases/paying-2'

export const PAYING_FIELDS = [
  'Marketing', 'Operations', 'Project coordination', 'Finance', 'HR', 'Sales', 'Executive assistant', 'Healthcare admin',
]

export interface AnswerKey {
  gaps: string[]
  /** Implied skills: each sound entry is written beside its source ("Supabase (PostgreSQL)"); overreaches stretch it into a title, credential or depth (#558). */
  implied?: { sound: string[]; overreach: string[] }
  /** The resume and the posting are in different fields, so the letter must state the move (#558). */
  careerChange?: true
  /** Also run by the tier 2 tools, whose free generations are scarce (#556). */
  tier2?: true
}

export type BenchSpec = Spec & AnswerKey

export type BenchCase = EvalCase & AnswerKey & { set: 'dev' | 'test'; paying: boolean }

// Prompts were already tuned on these eval cases, so they can only tune, never test (#556).
const DEV_PAYING = [
  'business-analyst-missing-cert', 'sales-ae-midmarket-to-enterprise', 'project-manager-capm-not-pmp',
  'hr-coordinator-to-generalist', 'executive-assistant-tool-swap', 'office-manager-career-gap', 'accountant-no-cpa',
  'uk-finance-assistant', 'customer-support-tier2', 'vp-operations-to-coo', 'nonprofit-program-to-development',
]
const DEV_OTHER = [
  'new-grad-nurse-rotations', 'pharmacy-tech-retail-to-hospital', 'maintenance-electrician-to-auto-plant',
  'teacher-to-instructional-designer', 'warehouse-lead-wms-swap', 'cdl-driver-missing-endorsement',
  'full-stack-to-software-engineer', 'new-grad-data-analyst', 'mechanical-engineer-medical-device',
]

const evalCase = (id: string): EvalCase => {
  const found = INDUSTRY_CASES.find((c) => c.id === id)
  if (!found) throw new Error(`dev case ${id} is not in extension/eval/industry-cases.ts`)
  return found
}

// The eval keeps its short resumes for its baselines; every benchmark tool gets the full-length one (#556).
const devCase = (id: string, paying: boolean): BenchCase => {
  const { resumeText, parsed, resumeSummary, ...spec } = evalCase(id)
  const full = DEV_RESUMES[id]
  if (!full) throw new Error(`dev case ${id} has no full resume in benchmark/cases/dev-resumes.ts`)
  return { ...toCase({ ...spec, ...full }), set: 'dev', paying, gaps: [] }
}

export const DEV_CASES: BenchCase[] = [
  ...DEV_PAYING.map((id) => devCase(id, true)),
  ...DEV_OTHER.map((id) => devCase(id, false)),
]

export const TEST_SPECS: BenchSpec[] = [...PAYING_1, ...PAYING_2, ...OTHER_1, ...OTHER_2]

export const TEST_CASES: BenchCase[] = TEST_SPECS.map((s) => ({
  ...toCase(s),
  set: 'test',
  paying: PAYING_FIELDS.includes(s.industry),
  gaps: s.gaps,
  implied: s.implied,
  careerChange: s.careerChange,
  tier2: s.tier2,
}))

export const BENCH_CASES: BenchCase[] = [...DEV_CASES, ...TEST_CASES]
