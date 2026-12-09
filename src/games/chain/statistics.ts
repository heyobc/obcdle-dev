import { chainStorageKey } from './playtest'

import type { Difficulty } from './answerEngine'
import type { GameMode } from './gameSession'
import type { SavedGame } from './gameStorage'

export type GameOutcome = 'won' | 'lost'
export type ModeFilter = GameMode | 'all'
export type DifficultyFilter = Difficulty | 'all'

export interface GameResult {
  id: string
  puzzleId: string
  mode: GameMode
  difficulty: Difficulty
  outcome: GameOutcome
  mistakes: number
  remainingLives: number
  hintsUsed: number
  alternativeAnswers: number
  solvedWords: number
  startedAt: number
  completedAt: number
}

interface StatisticsData {
  version: 1
  results: GameResult[]
}

export interface PlayerStatistics {
  played: number
  won: number
  lost: number
  winRate: number
  currentStreak: number
  bestStreak: number
  totalMistakes: number
  totalHints: number
  totalAlternativeAnswers: number
  totalSolvedWords: number
  perfectGames: number
  averageRemainingLives: number
  lifeDistribution: Record<number, number>
}

const STORAGE_KEY = chainStorageKey('obcdle_chain_statistics_v1')

function createEmptyData(): StatisticsData {
  return {
    version: 1,
    results: [],
  }
}

function isValidResult(
  value: unknown
): value is GameResult {

  if (!value || typeof value !== 'object') {
    return false
  }

  const result = value as GameResult

  return (
    typeof result.id === 'string' &&
    typeof result.puzzleId === 'string' &&

    ['classic', 'unlimited', 'daily']
      .includes(result.mode) &&

    ['easy', 'medium', 'hard']
      .includes(result.difficulty) &&

    ['won', 'lost'].includes(result.outcome) &&

    [
      result.mistakes,
      result.remainingLives,
      result.hintsUsed,
      result.alternativeAnswers,
      result.solvedWords,
      result.startedAt,
      result.completedAt,
    ].every(
      number =>
        Number.isFinite(number) &&
        number >= 0
    )
  )
}

export function loadStatistics(): StatisticsData {

  try {

    const raw = localStorage.getItem(STORAGE_KEY)

    if (!raw) return createEmptyData()

    const data = JSON.parse(raw)

    if (
      data.version !== 1 ||
      !Array.isArray(data.results)
    ) {
      return createEmptyData()
    }

    const results: GameResult[] =
      data.results.filter(isValidResult)

    const unique = new Map<string, GameResult>()

    for (const result of results) {
      unique.set(result.id, result)
    }

    return {
      version: 1,
      results: [...unique.values()],
    }

  } catch {
    return createEmptyData()
  }
}

function saveStatistics(
  data: StatisticsData
): boolean {

  try {

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(data)
    )

    return true

  } catch {
    return false
  }
}

function createResultId(game: SavedGame): string {

  // One result per daily puzzle.

  if (game.mode === 'daily') {
    return game.puzzle.id
  }

  // Preserve previous result ID format.

  return JSON.stringify([
    game.mode,
    game.puzzle.difficulty,
    game.puzzle.id,
    game.startedAt,
  ])
}

export function recordCompletedGame(
  game: SavedGame
): boolean {

  const won =
    game.activeRow >= game.currentSolution.length

  const lost =
    game.mistakes >= game.puzzle.mistake_limit

  if (!won && !lost) return false

  const data = loadStatistics()

  const id = createResultId(game)

  if (data.results.some(result => result.id === id)) {
    return true
  }

  const result: GameResult = {
    id,
    puzzleId: game.puzzle.id,
    mode: game.mode,
    difficulty: game.puzzle.difficulty,
    outcome: won ? 'won' : 'lost',
    mistakes: game.mistakes,

    remainingLives: Math.max(
      0,
      game.puzzle.mistake_limit - game.mistakes
    ),

    hintsUsed: game.hintsUsed,
    alternativeAnswers: game.alternativeAnswers,

    solvedWords: Math.max(
      0,
      Math.min(
        game.activeRow - 1,
        game.currentSolution.length - 1
      )
    ),

    startedAt: game.startedAt,
    completedAt: Date.now(),
  }

  data.results.push(result)

  return saveStatistics(data)
}

export function getGameResults(
  mode: ModeFilter = 'all',
  difficulty: DifficultyFilter = 'all'
): GameResult[] {

  return loadStatistics()
    .results
    .filter(
      result =>
        (mode === 'all' || result.mode === mode) &&
        (
          difficulty === 'all' ||
          result.difficulty === difficulty
        )
    )
    .sort(
      (first, second) =>
        first.completedAt - second.completedAt
    )
}

export function getStatistics(
  mode: ModeFilter = 'all',
  difficulty: DifficultyFilter = 'all'
): PlayerStatistics {

  const results = getGameResults(mode, difficulty)

  const played = results.length

  let won = 0
  let lost = 0
  let currentStreak = 0
  let bestStreak = 0
  let totalMistakes = 0
  let totalHints = 0
  let totalAlternativeAnswers = 0
  let totalSolvedWords = 0
  let perfectGames = 0
  let totalRemainingLives = 0

  const lifeDistribution: Record<number, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
    6: 0,
  }

  for (const result of results) {

    totalMistakes += result.mistakes
    totalHints += result.hintsUsed
    totalAlternativeAnswers += result.alternativeAnswers
    totalSolvedWords += result.solvedWords

    if (result.outcome === 'won') {

      won++
      currentStreak++

      bestStreak = Math.max(
        bestStreak,
        currentStreak
      )

      totalRemainingLives += result.remainingLives

      lifeDistribution[result.remainingLives] =
        (lifeDistribution[result.remainingLives] ?? 0) + 1

      if (result.mistakes === 0) {
        perfectGames++
      }

    } else {

      lost++
      currentStreak = 0
    }
  }

  return {
    played,
    won,
    lost,

    winRate: played
      ? Math.round((won / played) * 100)
      : 0,

    currentStreak,
    bestStreak,
    totalMistakes,
    totalHints,
    totalAlternativeAnswers,
    totalSolvedWords,
    perfectGames,

    averageRemainingLives: won
      ? Number((totalRemainingLives / won).toFixed(2))
      : 0,

    lifeDistribution,
  }
}
