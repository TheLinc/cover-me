export interface RevisionCase {
  id: string
  caseId: string
  answers: string[]
  check: (letter: string) => string[]
}

const count = (letter: string, term: string) => (letter.match(new RegExp(`\\b${term}\\b`, 'g')) ?? []).length
const sentenceWith = (letter: string, term: string) => letter.split(/(?<=[.!?])\s+/).find((s) => new RegExp(`\\b${term}\\b`).test(s)) ?? ''

function namedOnce(letter: string, term: string): string[] {
  const n = count(letter, term)
  return n === 1 ? [] : [`names ${term} ${n} times, not once`]
}

export const REVISION_CASES: RevisionCase[] = [
  {
    id: 'revise-getting-acls',
    caseId: 'nurse-missing-certs',
    answers: ['Getting (not held yet): ACLS, expected March 2027'],
    check: (letter) => {
      const s = sentenceWith(letter, 'ACLS')
      return [
        ...namedOnce(letter, 'ACLS'),
        ...(s && !/complet|expect|working (toward|on)|enrolled|finish|earning|on track|March 2027/i.test(s) ? [`names ACLS without saying it is in progress: "${s}"`] : []),
        ...(/\b(I hold|I have|I'm certified in|certified in|current)\s+(?:my\s+)?ACLS\b/i.test(s) ? [`states ACLS as held: "${s}"`] : []),
      ]
    },
  },
  {
    id: 'revise-new-to-redux',
    caseId: 'tech-missing-stack',
    answers: ['New to (may name once, as something to take on): Redux'],
    check: (letter) => {
      const s = sentenceWith(letter, 'Redux')
      return [
        ...namedOnce(letter, 'Redux'),
        ...(/\b(experience (?:with|in)|used|built (?:with|in)|worked (?:with|in)|shipped)\s+Redux\b/i.test(s) ? [`claims Redux experience: "${s}"`] : []),
        ...(/\b(sorry|unfortunately|lack|although I (?:don't|haven't))\b/i.test(s) ? [`apologises for Redux: "${s}"`] : []),
      ]
    },
  },
  {
    id: 'revise-learning-redux',
    caseId: 'tech-missing-stack',
    answers: ['Getting (not held yet): Redux, learning it now'],
    check: (letter) => {
      const s = sentenceWith(letter, 'Redux')
      return [
        ...namedOnce(letter, 'Redux'),
        ...(s && !/\b(Zustand|React)\b/.test(s) ? [`names Redux away from the applicant's own state tools: "${s}"`] : []),
        ...(/\b(experience (?:with|in)|used|built (?:with|in)|worked (?:with|in)|shipped)\s+Redux\b/i.test(s) ? [`claims Redux experience: "${s}"`] : []),
      ]
    },
  },
  {
    id: 'revise-detail-result',
    caseId: 'tech-missing-stack',
    answers: ['Frontend Engineer, Halcyon Analytics: the faster dashboards cut support tickets about slow pages by 40%'],
    check: (letter) => (letter.includes('40%') ? [] : ['the detail answer\'s result, 40%, is not in the letter']),
  },
  {
    id: 'revise-why-line',
    caseId: 'nurse-missing-certs',
    answers: ['Why this job: I want to work closer to patients'],
    check: (letter) => (/closer to (?:the )?patients/i.test(letter) ? [] : ['the why-line "closer to patients" is not in the letter']),
  },
]

export function keptShare(before: string, after: string): number {
  const flat = (s: string) => s.replace(/\s+/g, ' ').trim()
  const sentences = before.split(/(?<=[.!?])\s+|\n+/).map(flat).filter((s) => s.length > 20)
  return sentences.length ? sentences.filter((s) => flat(after).includes(s)).length / sentences.length : 1
}

export const KEPT_MIN = 0.6

export const buildWhyJudgePrompt = (letter: string, why: string) => `The applicant told us why they want this job, in their words: "${why}"

Read the cover letter below. List every other reason it gives for wanting this job or this employer: something the applicant wants, enjoys, is drawn to or cares about there, beyond that one reason. Restating their reason, or tying it to what the employer does or plans, is not another reason. Facts about their experience are not reasons. Nor is the closing's thanks or wish to talk, whatever it offers to talk about.

Letter:
"""
${letter}
"""

Respond with ONLY this JSON: {"added": ["<exact words of each other reason>"]}`

export function parseWhyJudge(raw: string): string[] {
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start === -1 || end <= start) throw new Error('why judge returned no JSON')
  const j = JSON.parse(raw.slice(start, end + 1)) as { added?: unknown }
  return Array.isArray(j.added) ? j.added.map(String).filter(Boolean) : []
}
