// Share of words changed between two texts, in steps of 10, so the usage count
// carries a value from a fixed list and never the text (#462, #587).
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
  return Math.round(10 * (1 - prev[b.length] / longest)) * 10
}
