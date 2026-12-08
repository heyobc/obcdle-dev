
import {
  createClues,
  matchesClue,
  hasTrustedRelation,
  type Difficulty,
} from './answerEngine'

import type {
  GameMode,
  GameSession,
  SessionPuzzle,
} from './gameSession'

import {
  getDailyDate,
  getDailyPuzzleDate,
} from './dailyChallenge'

export type MessageType =
  | 'normal'
  | 'success'
  | 'warning'
  | 'error'

export interface SavedGame {
  version: 1
  puzzle: SessionPuzzle
  mode: GameMode
  source: GameSession['source']
  currentSolution: string[]
  activeRow: number
  mistakes: number
  guess: string
  hintsUsed: number
  hintLetters: number
  alternativeAnswers: number
  message: string
  messageType: MessageType
  startedAt: number
}

export interface ActiveSlot {
  mode: GameMode
  difficulty: Difficulty
}

const LEGACY_STORAGE_KEY = 'obcdle_chain_save_v1'
const SLOT_STORAGE_KEY = 'obcdle_chain_slot_v2'
const ACTIVE_SLOT_KEY = 'obcdle_chain_active_slot_v2'

const CHAIN_LENGTHS = {
  easy: 4,
  medium: 5,
  hard: 6,
}

const HINT_LIMITS = {
  easy: 2,
  medium: 0,
  hard: 0,
}

const WORD_PATTERN =
  /^[abcçdefgğhıijklmnoöprsştuüvyz]+$/

const MODES: GameMode[] = [
  'classic',
  'unlimited',
  'daily',
]

const DIFFICULTIES: Difficulty[] = [
  'easy',
  'medium',
  'hard',
]

function getSlotKey(
  mode: GameMode,
  difficulty: Difficulty,
  date = getDailyDate()
): string {

  if (mode === 'daily') {
    return `${SLOT_STORAGE_KEY}_daily_${date}`
  }

  return `${SLOT_STORAGE_KEY}_${mode}_${difficulty}`
}

export function createSavedGame(
  session: GameSession
): SavedGame {

  return {
    version: 1,
    puzzle: session.puzzle,
    mode: session.mode,
    source: session.source,
    currentSolution: [...session.puzzle.solution],
    activeRow: 1,
    mistakes: 0,
    guess: '',
    hintsUsed: 0,
    hintLetters: 0,
    alternativeAnswers: 0,

    message:
      session.notice ??
      'Verilen ilk harften devam et.',

    messageType:
      session.notice ? 'warning' : 'normal',

    startedAt: Date.now(),
  }
}

function validInteger(
  value: unknown,
  minimum: number,
  maximum: number
): boolean {

  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= minimum &&
    value <= maximum
  )
}

function validChain(
  chain: unknown,
  expectedLength: number
): chain is string[] {

  if (!Array.isArray(chain)) return false

  if (chain.length !== expectedLength) return false

  if (
    !chain.every(word =>
      typeof word === 'string' &&
      WORD_PATTERN.test(word) &&
      word.length >= 2 &&
      word.length <= 12
    )
  ) {
    return false
  }

  if (new Set(chain).size !== chain.length) {
    return false
  }

  return chain.slice(0, -1).every(
    (word, index) =>
      hasTrustedRelation(word, chain[index + 1])
  )
}

export function validateSavedGame(
  value: unknown
): value is SavedGame {

  if (!value || typeof value !== 'object') {
    return false
  }

  const game = value as SavedGame

  if (game.version !== 1) return false

  const puzzle = game.puzzle

  if (
    !puzzle ||
    typeof puzzle.id !== 'string' ||
    puzzle.review_status !== 'approved' ||
    !DIFFICULTIES.includes(puzzle.difficulty) ||
    !MODES.includes(game.mode)
  ) {
    return false
  }

  if (
    !['classic', 'dynamic', 'fallback', 'daily']
      .includes(game.source)
  ) {
    return false
  }

  if (
    game.mode === 'classic' &&
    game.source !== 'classic'
  ) {
    return false
  }

  if (
    game.mode === 'unlimited' &&
    !['dynamic', 'fallback'].includes(game.source)
  ) {
    return false
  }

  if (
    game.mode === 'daily' &&
    (
      game.source !== 'daily' ||
      puzzle.difficulty !== 'medium' ||
      !getDailyPuzzleDate(puzzle)
    )
  ) {
    return false
  }

  const difficulty = puzzle.difficulty
  const totalWords = CHAIN_LENGTHS[difficulty]
  const hintLimit = HINT_LIMITS[difficulty]

  if (!validInteger(puzzle.mistake_limit, 1, 20)) {
    return false
  }

  if (
    !validChain(puzzle.solution, totalWords) ||
    !validChain(game.currentSolution, totalWords)
  ) {
    return false
  }

  if (puzzle.solution[0] !== game.currentSolution[0]) {
    return false
  }

  const clues = createClues(
    puzzle.solution,
    difficulty
  )

  if (
    !game.currentSolution.every(
      (word, index) =>
        matchesClue(word, clues[index])
    )
  ) {
    return false
  }

  if (
    !validInteger(game.activeRow, 1, totalWords) ||
    !validInteger(game.mistakes, 0, puzzle.mistake_limit) ||
    !validInteger(game.hintsUsed, 0, hintLimit) ||
    !validInteger(game.hintLetters, 0, game.hintsUsed) ||
    !validInteger(game.alternativeAnswers, 0, game.activeRow - 1)
  ) {
    return false
  }

  if (
    typeof game.guess !== 'string' ||
    (game.guess !== '' && !WORD_PATTERN.test(game.guess))
  ) {
    return false
  }

  const won = game.activeRow >= totalWords

  const lost =
    game.mistakes >= puzzle.mistake_limit

  if (won && lost) return false

  if (won || lost) {

    if (game.guess !== '') return false

  } else {

    const currentWord =
      game.currentSolution[game.activeRow]

    if (game.hintLetters > currentWord.length - 1) {
      return false
    }

    const maximumGuessLength =
      difficulty === 'hard'
        ? 30
        : Math.max(
            0,
            currentWord.length - 1 - game.hintLetters
          )

    if (game.guess.length > maximumGuessLength) {
      return false
    }
  }

  if (
    typeof game.message !== 'string' ||
    !['normal', 'success', 'warning', 'error']
      .includes(game.messageType)
  ) {
    return false
  }

  return (
    typeof game.startedAt === 'number' &&
    Number.isFinite(game.startedAt) &&
    game.startedAt > 0
  )
}

export function loadActiveSlot(): ActiveSlot | null {

  try {

    const raw = localStorage.getItem(ACTIVE_SLOT_KEY)

    if (!raw) return null

    const data = JSON.parse(raw) as ActiveSlot

    if (
      !data ||
      !MODES.includes(data.mode) ||
      !DIFFICULTIES.includes(data.difficulty)
    ) {
      return null
    }

    return data

  } catch {
    return null
  }
}

export function saveActiveSlot(
  mode: GameMode,
  difficulty: Difficulty
): boolean {

  try {

    localStorage.setItem(
      ACTIVE_SLOT_KEY,
      JSON.stringify({ mode, difficulty })
    )

    return true

  } catch {
    return false
  }
}

export function loadSavedGame(
  mode: GameMode,
  difficulty: Difficulty,
  date = getDailyDate()
): SavedGame | null {

  try {

    const raw = localStorage.getItem(
      getSlotKey(mode, difficulty, date)
    )

    if (!raw) return null

    const data: unknown = JSON.parse(raw)

    if (!validateSavedGame(data)) return null

    if (
      data.mode !== mode ||
      data.puzzle.difficulty !== difficulty
    ) {
      return null
    }

    if (
      mode === 'daily' &&
      getDailyPuzzleDate(data.puzzle) !== date
    ) {
      return null
    }

    return data

  } catch {
    return null
  }
}

export function saveGame(game: SavedGame): boolean {

  try {

    const date = game.mode === 'daily'
      ? getDailyPuzzleDate(game.puzzle)
      : getDailyDate()

    if (!date) return false

    localStorage.setItem(
      getSlotKey(
        game.mode,
        game.puzzle.difficulty,
        date
      ),
      JSON.stringify(game)
    )

    return true

  } catch {
    return false
  }
}

export function clearSavedGame(
  mode: GameMode,
  difficulty: Difficulty
): boolean {

  // Daily puzzles cannot be reset.

  if (mode === 'daily') return false

  try {

    localStorage.removeItem(
      getSlotKey(mode, difficulty)
    )

    return true

  } catch {
    return false
  }
}

export function migrateLegacySave(): boolean {

  try {

    const raw = localStorage.getItem(LEGACY_STORAGE_KEY)

    if (!raw) return false

    const data: unknown = JSON.parse(raw)

    if (!validateSavedGame(data)) return false

    const mode = data.mode
    const difficulty = data.puzzle.difficulty

    if (!loadSavedGame(mode, difficulty)) {

      if (!saveGame(data)) return false
    }

    if (!loadActiveSlot()) {

      if (!saveActiveSlot(mode, difficulty)) {
        return false
      }
    }

    localStorage.removeItem(LEGACY_STORAGE_KEY)

    return true

  } catch {
    return false
  }
}

export function getSavedGames(): SavedGame[] {

  const games: SavedGame[] = []

  for (const mode of MODES) {

    for (const difficulty of DIFFICULTIES) {

      if (mode === 'daily' && difficulty !== 'medium') {
        continue
      }

      const game = loadSavedGame(mode, difficulty)

      if (game) games.push(game)
    }
  }

  return games
}

export function getGameStatus(
  game: SavedGame
): 'playing' | 'won' | 'lost' {

  if (game.activeRow >= game.currentSolution.length) {
    return 'won'
  }

  if (game.mistakes >= game.puzzle.mistake_limit) {
    return 'lost'
  }

  return 'playing'
}
