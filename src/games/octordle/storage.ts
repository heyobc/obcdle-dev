import { BOARD_COUNT, getOutcome, GUESS_LIMITS, isTurkishWord, WORD_LENGTH, type Difficulty, type Game } from './engine'
import { dictionaryVersionFor, slotDifficulty, targetsFor, type Mode, type RecentGames, type Slot } from './modes'
import { guessWords, legacyVersion, vocabularyFor } from './words'
import { localDictionary } from './localDictionary'

const STORAGE_KEY = localDictionary?.publication ? 'obcdle_sekizle_pages_v1' : 'obcdle_octordle_v1'
export type Round = {
  game: Game
  draft: string
  dictionaryVersion: string
  id?: string
  startedAt?: number
  finishedAt?: number
}

export function slotKey(slot: Slot) {
  // The original keys already correspond exactly to the three Classic slots.
  if (slot.mode === 'classic') return slot.difficulty === 'medium' ? STORAGE_KEY : `${STORAGE_KEY}:${slot.difficulty}`
  if (slot.mode === 'daily') return `${STORAGE_KEY}:daily:${slot.date}`
  return `${STORAGE_KEY}:unlimited:${slot.difficulty}`
}

function validTargets(value: unknown): value is string[] {
  return Array.isArray(value) && value.length === BOARD_COUNT && new Set(value).size === BOARD_COUNT &&
    value.every(word => typeof word === 'string' && isTurkishWord(word))
}

export function roundVocabulary(round: Round): ReadonlySet<string> {
  const words = vocabularyFor(round.dictionaryVersion) ?? guessWords
  return round.game.targets.every(word => words.has(word)) ? words : new Set([...words, ...round.game.targets])
}

export function storedRound(slot: Slot): Round | null {
  try {
    const saved = JSON.parse(localStorage.getItem(slotKey(slot)) ?? 'null') as Partial<Game & Omit<Round, "game">> | null
    const difficulty = slotDifficulty(slot)
    if (saved && validTargets(saved.targets) &&
        Array.isArray(saved.guesses) && saved.guesses.length <= GUESS_LIMITS[difficulty] &&
        new Set(saved.guesses).size === saved.guesses.length &&
        saved.guesses.every(word => typeof word === 'string' && isTurkishWord(word))) {
      const game = { targets: saved.targets, guesses: saved.guesses }
      if (getOutcome({ ...game, guesses: game.guesses.slice(0, -1) }, difficulty) === 'playing') {
        const draft = typeof saved.draft === 'string' && saved.draft.length <= WORD_LENGTH &&
          /^[abcçdefgğhıijklmnoöprsştuüvyz]*$/.test(saved.draft) ? saved.draft : ''
        return {
          game, draft,
          dictionaryVersion: typeof saved.dictionaryVersion === 'string' && saved.dictionaryVersion.length > 0 &&
            saved.dictionaryVersion.length <= 64 ? saved.dictionaryVersion : legacyVersion,
          ...(typeof saved.id === 'string' && saved.id.length <= 100 ? { id: saved.id } : {}),
          ...(typeof saved.startedAt === 'number' && Number.isFinite(saved.startedAt) ? { startedAt: saved.startedAt } : {}),
          ...(typeof saved.finishedAt === 'number' && Number.isFinite(saved.finishedAt) ? { finishedAt: saved.finishedAt } : {}),
        }
      }
    }
  } catch {
    // Missing or unreadable data leaves the current slot playable.
  }
  return null
}

function createRound(slot: Slot, recent: RecentGames): Round {
  const startedAt = Date.now()
  const id = globalThis.crypto?.randomUUID?.() ?? `${startedAt}-${Math.random().toString(36).slice(2)}`
  return { game: { targets: targetsFor(slot, recent), guesses: [] }, draft: '',
    dictionaryVersion: dictionaryVersionFor(slot), id, startedAt }
}

export function loadRound(slot: Slot, recent: RecentGames): Round {
  return storedRound(slot) ?? createRound(slot, recent)
}

export function restartRound(slot: Slot, recent: RecentGames): Round | null {
  if (slot.mode === 'daily') return null
  return createRound(slot, recent)
}

export function loadDifficulty(): Difficulty {
  try {
    const value = localStorage.getItem(`${STORAGE_KEY}:difficulty`)
    if (value === 'easy' || value === 'hard') return value
  } catch {
    // Storage may be blocked.
  }
  return 'medium'
}

export function loadMode(): Mode {
  try {
    const value = localStorage.getItem(`${STORAGE_KEY}:mode`)
    if (value === 'unlimited' || value === 'daily') return value
  } catch {
    // Storage may be blocked.
  }
  return 'classic'
}

export function loadRecent(): RecentGames {
  try {
    const value = JSON.parse(localStorage.getItem(`${STORAGE_KEY}:recent`) ?? 'null')
    return {
      classic: Array.isArray(value?.classic) ? value.classic.filter(validTargets).slice(0, 5) : [],
      unlimited: Array.isArray(value?.unlimited) ? value.unlimited.filter(validTargets).slice(0, 5) : [],
    }
  } catch {
    return { classic: [], unlimited: [] }
  }
}

export function saveRound(slot: Slot, { game, ...details }: Round) {
  try {
    const key = slotKey(slot)
    if (slot.mode === 'daily') {
      const previous = storedRound(slot)
      if (previous && (getOutcome(previous.game) !== 'playing' || previous.game.guesses.length > game.guesses.length)) {
        const saved = JSON.parse(localStorage.getItem(key) ?? 'null')
        if (saved && !saved.dictionaryVersion) {
          localStorage.setItem(key, JSON.stringify({ ...saved, dictionaryVersion: previous.dictionaryVersion }))
        }
        return
      }
    }
    localStorage.setItem(key, JSON.stringify({ ...game, ...details }))
  } catch {
    // The in-memory round remains playable without persistent storage.
  }
}

export function savePreferences(mode: Mode, difficulty: Difficulty, recent: RecentGames) {
  try {
    localStorage.setItem(`${STORAGE_KEY}:mode`, mode)
    localStorage.setItem(`${STORAGE_KEY}:difficulty`, difficulty)
    localStorage.setItem(`${STORAGE_KEY}:recent`, JSON.stringify(recent))
  } catch {
    // In-memory preferences still apply.
  }
}
