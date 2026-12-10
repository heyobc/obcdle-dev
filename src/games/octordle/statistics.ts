import { BOARD_COUNT, GUESS_LIMITS, type Difficulty } from './engine'
import { istanbulDate, type Mode, type Slot } from './modes'
import { dayMs, getResult, type Result } from './results'
import { storedRound } from './storage'
import { localDictionary } from './localDictionary'

const prefix = localDictionary?.publication ? 'obcdle_sekizle_pages_stats_v1:' : 'obcdle_octordle_stats_v1:'
const difficulties = ['easy', 'medium', 'hard'] as const
const replayModes = ['classic', 'unlimited'] as const

export function recordResult(result: Result) {
  try {
    const key = prefix + result.id
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(result))
  } catch {
    // The result screen still works when storage is unavailable.
  }
}

function parseResult(raw: string | null): Result | null {
  try {
    const value = JSON.parse(raw ?? 'null') as Result | null
    if (!value || typeof value.id !== 'string' || typeof value.won !== 'boolean' ||
        !difficulties.includes(value.difficulty) || (value.mode !== 'daily' && !replayModes.includes(value.mode)) ||
        !Number.isInteger(value.used) || value.used < 1 || value.used > GUESS_LIMITS[value.difficulty] ||
        !Array.isArray(value.solvedAt) || value.solvedAt.length !== BOARD_COUNT ||
        !value.solvedAt.every(item => item === null || (Number.isInteger(item) && item >= 1 && item <= value.used)) ||
        value.won !== value.solvedAt.every(item => item !== null) ||
        (value.mode === 'daily' && (typeof value.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.date)))) return null
    return value
  } catch {
    return null
  }
}

export function loadResults(): Result[] {
  const results = new Map<string, Result>()
  const slots: Slot[] = replayModes.flatMap(mode => difficulties.map(difficulty => ({ mode, difficulty })))
  try {
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index)
      if (!key) continue
      if (key.startsWith(prefix)) {
        const result = parseResult(localStorage.getItem(key))
        if (result) results.set(result.id, result)
      }
      const date = key.match(/^obcdle_octordle_v1:daily:(\d{4}-\d{2}-\d{2})$/)?.[1]
      if (date) slots.push({ mode: 'daily', date })
    }
    // Include completed saves made before the statistics ledger existed.
    for (const slot of slots) {
      const round = storedRound(slot)
      const result = round && getResult(slot, round)
      if (result && !results.has(result.id)) results.set(result.id, result)
    }
  } catch {
    // Return the records read successfully.
  }
  return [...results.values()]
}

function dateStreak(dates: string[], today: string) {
  const days = new Set(dates.map(date => Date.parse(date) / dayMs))
  const currentDay = Date.parse(today) / dayMs
  let ending = days.has(currentDay) ? currentDay : currentDay - 1
  let current = 0
  while (days.has(ending)) { current++; ending-- }
  let longest = 0
  for (const first of days) {
    if (days.has(first - 1)) continue
    let length = 1
    while (days.has(first + length)) length++
    longest = Math.max(longest, length)
  }
  return { current, longest }
}

export function summarizeResults(
  results: Result[],
  mode: Mode | 'all' = 'all',
  difficulty: Difficulty | 'all' = 'all',
  today = istanbulDate(),
) {
  const filtered = results.filter(entry => (mode === 'all' || entry.mode === mode) &&
    (difficulty === 'all' || entry.difficulty === difficulty))
    .sort((first, second) => (first.finishedAt ?? 0) - (second.finishedAt ?? 0) ||
      (first.date ?? '').localeCompare(second.date ?? ''))
  const wins = filtered.filter(entry => entry.won)
  const limit = difficulty === 'all' ? (mode === 'daily' ? GUESS_LIMITS.medium : GUESS_LIMITS.easy) : GUESS_LIMITS[difficulty]
  const distribution = Array<number>(limit).fill(0)
  let current = 0
  let longest = 0
  let solved = 0
  for (const entry of filtered) {
    current = entry.won ? current + 1 : 0
    longest = Math.max(longest, current)
    solved += entry.solvedAt.filter(index => index !== null).length
    if (entry.won) distribution[entry.used - 1]++
  }
  const daily = filtered.filter(entry => entry.mode === 'daily' && entry.date && entry.date <= today)
  const attendance = dateStreak(daily.flatMap(entry => entry.date ? [entry.date] : []), today)
  const dailyWins = dateStreak(daily.flatMap(entry => entry.won && entry.date ? [entry.date] : []), today)
  if (daily.some(entry => entry.date === today && !entry.won)) dailyWins.current = 0

  return {
    played: filtered.length, wins: wins.length, losses: filtered.length - wins.length,
    winRate: filtered.length ? 100 * wins.length / filtered.length : 0,
    current, longest, averageSolved: filtered.length ? solved / filtered.length : null,
    averageWinGuesses: wins.length ? wins.reduce((sum, entry) => sum + entry.used, 0) / wins.length : null,
    distribution, dailyPlayed: daily.length, attendance, dailyWins,
  }
}
