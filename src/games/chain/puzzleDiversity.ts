const generalVerbs = new Set([
  'yapmak', 'açmak', 'kapatmak', 'yıkamak', 'okumak', 'hazırlamak',
  'ayarlamak', 'kullanmak', 'almak', 'vermek',
])

// Familiar lexical expressions whose verb is part of the expected phrase.
const fixedExpressions = new Set([
  'karar vermek', 'karar almak', 'ele almak', 'kulak vermek', 'yol almak',
  'yüz vermek', 'omuz vermek', 'söz vermek', 'söz almak', 'izin vermek',
  'nefes almak', 'nefes vermek', 'ödünç almak', 'işe almak', 'cevap vermek',
])

export function shorterChainPenalty(chain: string[], lowerLevelChains: ReadonlySet<string>): number {
  let penalty = 0
  for (let length = 4; length < chain.length; length++) {
    for (let start = 0; start <= chain.length - length; start++) {
      if (lowerLevelChains.has(JSON.stringify(chain.slice(start, start + length)))) penalty += 16
    }
  }
  return penalty
}

export function generalVerbCount(chain: string[]): number {
  return chain.slice(1).filter((word, i) =>
    generalVerbs.has(word) && !fixedExpressions.has(chain[i] + ' ' + word),
  ).length
}

export function puzzleOverlap(first: string[], second: string[]) {
  let sharedEdges = 0
  let longest = 0
  for (let i = 0; i < first.length; i++) {
    for (let j = 0; j < second.length; j++) {
      if (first[i] !== second[j]) continue
      if (i + 1 < first.length && j + 1 < second.length && first[i + 1] === second[j + 1]) sharedEdges++
      let length = 1
      while (i + length < first.length && j + length < second.length &&
             first[i + length] === second[j + length]) length++
      longest = Math.max(longest, length)
    }
  }
  const shortest = Math.min(first.length, second.length)
  const sameStart = first[0] === second[0]
  const exact = first.length === second.length && longest === first.length
  const family = longest >= 4 || (longest >= 3 && (sameStart || longest >= shortest - 1))
  return { sharedEdges, longest, sameStart, exact, family }
}

export function playtestDiversityPenalty(chain: string[], previous: string[][]): number {
  const generic = generalVerbCount(chain)
  let penalty = generic * 26
  for (let i = 0; i < Math.min(previous.length, 15); i++) {
    const overlap = puzzleOverlap(chain, previous[i])
    const recency = i < 4 ? 4 - i : 0
    if (overlap.exact) penalty += 200 + recency * 1000
    else if (overlap.family) penalty += 36 + recency * 650
    if (overlap.sameStart) penalty += 12 + recency * 45
    penalty += overlap.sharedEdges * (7 + recency * 16)
    if (overlap.longest >= 3) penalty += (overlap.longest - 2) * (10 + recency * 18)
    if (generic && i < 5) penalty += generic * generalVerbCount(previous[i]) * (5 - i) * 7
  }
  return penalty
}
