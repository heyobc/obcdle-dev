import { BOARD_COUNT, selectTargets, type Difficulty } from './engine'
import { answerWords } from './words'

export type ReplayMode = 'classic' | 'unlimited'
export type Mode = ReplayMode | 'daily'
export type Slot = { mode: ReplayMode; difficulty: Difficulty } | { mode: 'daily'; date: string }
export type RecentGames = Record<ReplayMode, string[][]>

const recentLimit = 5
const dayFormatter = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul', dateStyle: 'short' })

// Fixed sets made from the existing answer list, in a stable order.
const classicSetCount = Math.floor(answerWords.length / BOARD_COUNT)
const classicSets = Array.from({ length: classicSetCount }, (_, start) =>
  Array.from({ length: BOARD_COUNT }, (_, index) => answerWords[start + index * classicSetCount]),
)

export function istanbulDate(date = new Date()) {
  return dayFormatter.format(date)
}

export function dailyTargets(date: string) {
  let seed = 2166136261
  for (const char of date) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619)
  return selectTargets(answerWords, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2 ** 32
  })
}

export function slotDifficulty(slot: Slot): Difficulty {
  return slot.mode === 'daily' ? 'medium' : slot.difficulty
}

export function targetsFor(slot: Slot, recent: RecentGames, random = Math.random): string[] {
  if (slot.mode === 'daily') return dailyTargets(slot.date)
  const history = recent[slot.mode]
  if (slot.mode === 'classic') {
    const fresh = classicSets.filter(set => !history.some(previous => set.every(word => previous.includes(word))))
    const choices = fresh.length ? fresh : classicSets
    return [...choices[Math.floor(random() * choices.length)]]
  }

  const previouslySeen = new Set(history.flat())
  const fresh = answerWords.filter(word => !previouslySeen.has(word))
  if (fresh.length >= BOARD_COUNT) return selectTargets(fresh, random)

  // If the pool shrinks, fill the remaining positions from the least recently used words.
  const lastSeen = (word: string) => history.findIndex(previous => previous.includes(word))
  const fallback = answerWords.filter(word => previouslySeen.has(word))
    .sort((first, second) => lastSeen(second) - lastSeen(first))
  return [...fresh, ...fallback].slice(0, BOARD_COUNT)
}

export function rememberTargets(history: RecentGames, slot: Slot, targets: string[]): RecentGames {
  if (slot.mode === 'daily') return history
  const previous = history[slot.mode]
  if (previous[0]?.every((word, index) => word === targets[index])) return history
  return { ...history, [slot.mode]: [targets, ...previous].slice(0, recentLimit) }
}
