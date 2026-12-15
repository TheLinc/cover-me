import type { CoverJob } from '../types'

// Steps of 10 keep the usage count to values from a fixed list, never the text (#462).
// Rounding up keeps a one-word fix apart from an untouched letter (#587).
export function changedShare(before: string, after: string): number {
  const a = before.split(/\s+/).filter(Boolean)
  const b = after.split(/\s+/).filter(Boolean)
  const longest = Math.max(a.length, b.length)
  if (!longest) return 0
  let prev: number[] = new Array(b.length + 1).fill(0)
  for (const word of a) {
    const row = [0]
    for (let j = 0; j < b.length; j++) row.push(word === b[j] ? prev[j] + 1 : Math.max(prev[j + 1], row[j]))
    prev = row
  }
  return Math.ceil((longest - prev[b.length]) * 10 / longest) * 10
}

// The stored run keeps the letter as generated. A regenerate that finished with the
// panel closed leaves a newer run than the letter shown, so createdAt must match (#587).
export function letterChanged(run: CoverJob | undefined, createdAt: string, shown: string): number | undefined {
  return run?.status === 'done' && run.letter && run.createdAt === createdAt ? changedShare(run.letter, shown) : undefined
}
