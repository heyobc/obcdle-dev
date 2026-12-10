import { BOARD_COUNT, selectTargets, type Difficulty } from './engine'
import { answerWords, dictionaryVersion, legacyAnswerWords, legacyVersion } from './words'
import { localDictionary } from './localDictionary'
import { productionDailyCalendar } from './dailyCalendar'

export type ReplayMode = 'classic' | 'unlimited'
export type Mode = ReplayMode | 'daily'
export type Slot = { mode: ReplayMode; difficulty: Difficulty } | { mode: 'daily'; date: string }
export type RecentGames = Record<ReplayMode, string[][]>

const recentLimit = 5
const dayFormatter = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul', dateStyle: 'short' })
// Keep snapshots in date order when a new local dictionary is introduced.
// This date controls a local dictionary cutover, not published daily numbering.
const dailySnapshots = [
  { from: '2026-12-11', dictionary: localDictionary },
]

function dailySnapshot(date: string) {
  if (localDictionary?.publication) {
    const season = productionDailyCalendar.findLast(entry => entry.from <= date)
    return season?.version === localDictionary.version ? localDictionary : null
  }
  const snapshot = dailySnapshots.findLast(entry => entry.from <= date && entry.dictionary)
  return snapshot?.dictionary ?? { version: legacyVersion, answers: legacyAnswerWords }
}

export function dictionaryVersionFor(slot: Slot) {
  return slot.mode === 'daily' ? dailySnapshot(slot.date)?.version ?? dictionaryVersion : dictionaryVersion
}

// Fixed sets made from the existing answer list, in a stable order.
const classicSetCount = Math.ceil(answerWords.length / BOARD_COUNT)
const classicSets = Array.from({ length: classicSetCount }, (_, start) =>
  Array.from({ length: BOARD_COUNT }, (_, index) => answerWords[(start + index * classicSetCount) % answerWords.length]),
)

export function istanbulDate(date = new Date()) {
  return dayFormatter.format(date)
}

export function dailyTargets(date: string) {
  const snapshot = dailySnapshot(date)
  if (!snapshot) throw new RangeError('Sekizle Günlük bu tarih için yapılandırılmadı')
  let seed = 2166136261
  for (const char of date) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619)
  return selectTargets(snapshot.answers, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2 ** 32
  })
}

export function dailyAvailable(date = istanbulDate()) {
  return dailySnapshot(date) !== null
}

export function slotDifficulty(slot: Slot): Difficulty {
  return slot.mode === 'daily' ? 'medium' : slot.difficulty
}

export function targetsFor(slot: Slot, recent: RecentGames, random = Math.random): string[] {
  if (slot.mode === 'daily') return dailyTargets(slot.date)
  const history = recent[slot.mode]
  const lastSeen = (word: string) => history.findIndex(previous => previous.includes(word))
  if (slot.mode === 'classic') {
    const fresh = classicSets.filter(set => !history.some(previous => set.every(word => previous.includes(word))))
    const candidates = fresh.length ? fresh : classicSets
    const score = (set: string[]) => set.reduce((total, word) => {
      const index = lastSeen(word)
      return total + (index < 0 ? 0 : history.length - index)
    }, 0)
    const minimum = Math.min(...candidates.map(score))
    const choices = candidates.filter(set => score(set) === minimum)
    return [...choices[Math.floor(random() * choices.length)]]
  }

  const previouslySeen = new Set(history.flat())
  const fresh = answerWords.filter(word => !previouslySeen.has(word))
  if (fresh.length >= BOARD_COUNT) return selectTargets(fresh, random)

  // If the pool shrinks, fill the remaining positions from the least recently used words.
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
