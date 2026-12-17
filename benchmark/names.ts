import { createHash } from 'node:crypto'

export const words = (text: string): string[] =>
  text.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean)

export const nameHash = (name: string): string => createHash('sha256').update(words(name).join(' ')).digest('hex')

export const MAX_NAME_WORDS = 6

// The postings' real company and product names stay out of this public repo, so the check compares hashes (#556).
export function namedSources(text: string, hashes: Set<string>): string[] {
  const w = words(text)
  const hits = new Set<string>()
  for (let i = 0; i < w.length; i++) {
    for (let n = 1; n <= MAX_NAME_WORDS && i + n <= w.length; n++) {
      const phrase = w.slice(i, i + n).join(' ')
      if (hashes.has(nameHash(phrase))) hits.add(phrase)
    }
  }
  return [...hits]
}
