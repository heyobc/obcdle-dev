import { chainStorageKey, isOriginal, isPages, isPlaytest } from './playtest'

import type { Difficulty } from './answerEngine'

import { generateDynamicPuzzle } from './puzzleGenerator'

import {
  loadHistory,
  selectNextPuzzle,
} from './history'

import { loadFeedback } from './feedback'

import { getDailyPuzzle } from './dailyChallenge'

export type GameMode =
  | 'classic'
  | 'unlimited'
  | 'daily'

export interface SessionPuzzle {
  id: string
  difficulty: Difficulty
  solution: string[]
  mistake_limit: number
  review_status: string
  source?: string
  daily_order?: number
}

type GameHistory = ReturnType<typeof loadHistory>

interface SessionOptions {
  available: SessionPuzzle[]
  difficulty: Difficulty
  mode: GameMode
  history: GameHistory
}

export interface GameSession {
  puzzle: SessionPuzzle
  history: GameHistory
  mode: GameMode
  source: 'classic' | 'dynamic' | 'fallback' | 'daily'
  notice?: string
}

const MODE_KEY = chainStorageKey('obcdle_chain_mode_v1')

export function loadGameMode(): GameMode {

  try {

    const value = localStorage.getItem(MODE_KEY)

    if (value === 'unlimited' || value === 'daily') {
      return value
    }

    return 'classic'

  } catch {
    return 'classic'
  }
}

export function saveGameMode(mode: GameMode) {

  try {
    localStorage.setItem(MODE_KEY, mode)
  } catch {
    console.warn('Game mode could not be saved.')
  }
}

function filterPlayablePuzzles(
  puzzles: SessionPuzzle[]
): SessionPuzzle[] {

  const feedback = loadFeedback()

  const dislikedChains = new Set(
    Object.values(feedback.puzzleVotes)
      .filter(vote => vote.vote === 'dislike')
      .map(vote => JSON.stringify(vote.solution))
  )

  const dislikedRelations = new Set(
    Object.values(feedback.relationVotes)
      .filter(vote => vote.vote === 'dislike')
      .map(vote =>
        JSON.stringify([vote.first, vote.second])
      )
  )

  return puzzles.filter(puzzle => {

    if (dislikedChains.has(
      JSON.stringify(puzzle.solution)
    )) {
      return false
    }

    return puzzle.solution.slice(0, -1).every(
      (word, index) =>
        !dislikedRelations.has(
          JSON.stringify([
            word,
            puzzle.solution[index + 1],
          ])
        )
    )
  })
}

export function createGameSession({
  available,
  difficulty,
  mode,
  history,
}: SessionOptions): GameSession {

  // Daily Challenge

  if (mode === 'daily') {

    return {
      puzzle: getDailyPuzzle(available),
      history,
      mode,
      source: 'daily',
    }
  }

  const difficultyPool = available.filter(
    puzzle => puzzle.difficulty === difficulty
  )

  const preferredPool =
    filterPlayablePuzzles(difficultyPool)

  const lowerLevelChains = (isPlaytest || isPages) && difficulty !== 'easy'
    ? new Set(available.filter(puzzle => puzzle.difficulty === 'easy' ||
        (difficulty === 'hard' && puzzle.difficulty === 'medium')).map(puzzle => JSON.stringify(puzzle.solution)))
    : undefined

  // Unlimited Mode

  if (mode === 'unlimited') {

    const dynamicPuzzle = generateDynamicPuzzle({
      difficulty,
      lowerLevelChains,

      previousSolutions: history.recent.map(
        entry => entry.solution
      ),

      // The curated Original graph shares paths with Classic, so Unlimited may generate them
      // independently while still excluding recent solutions and disliked content.
      excludedSolutions: isOriginal || isPages ? [] : available.map(
        puzzle => puzzle.solution
      ),
    })

    if (dynamicPuzzle) {

      const selected = selectNextPuzzle(
        [dynamicPuzzle],
        difficulty,
        history
      )

      return {
        ...selected,

        history: {
          ...selected.history,

          usedIds: {
            ...history.usedIds,
          },
        },

        mode,
        source: 'dynamic',
      }
    }

    const fallbackPool = preferredPool.length
      ? preferredPool
      : difficultyPool

    if (!fallbackPool.length) {
      throw new Error('No puzzle available.')
    }

    const selected = selectNextPuzzle(
      fallbackPool,
      difficulty,
      history,
      lowerLevelChains
    )

    return {
      ...selected,
      mode,
      source: 'fallback',

      notice: preferredPool.length
        ? undefined
        : 'Tercihlerine uyan yeni bulmaca kalmadı.',
    }
  }

  // Classic Mode

  const classicPool = preferredPool.length
    ? preferredPool
    : difficultyPool

  if (!classicPool.length) {
    throw new Error('No classic puzzle available.')
  }

  const selected = selectNextPuzzle(
    classicPool,
    difficulty,
    history,
    lowerLevelChains
  )

  return {
    ...selected,
    mode,
    source: 'classic',

    notice: preferredPool.length
      ? undefined
      : 'Tercihlerine uyan klasik bulmaca kalmadı.',
  }
}
