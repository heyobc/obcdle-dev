import { chainStorageKey, isPages, isPlaytest } from './playtest'
import { playtestDiversityPenalty, puzzleOverlap, shorterChainPenalty } from './puzzleDiversity'

const useDiversity = isPlaytest || isPages

type Difficulty = 'easy' | 'medium' | 'hard'

interface HistoryPuzzle {
  id: string
  difficulty: Difficulty
  solution: string[]
}

interface HistoryEntry extends HistoryPuzzle {
  playedAt: string
}

interface GameHistory {
  version: number
  recent: HistoryEntry[]
  usedIds: Record<Difficulty, string[]>
}

const STORAGE_KEY = chainStorageKey('obcdle_chain_history_v1')

const MAX_HISTORY = 100

const START_COOLDOWN = 10
const EDGE_COOLDOWN = 5
const SEGMENT_COOLDOWN = 15

function emptyHistory(): GameHistory {
  return {
    version: 1,
    recent: [],
    usedIds: {
      easy: [],
      medium: [],
      hard: [],
    },
  }
}

export function loadHistory(): GameHistory {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)

    if (!raw) return emptyHistory()

    const data = JSON.parse(raw) as GameHistory

    if (
      data.version !== 1 ||
      !Array.isArray(data.recent) ||
      !data.usedIds ||
      !Array.isArray(data.usedIds.easy) ||
      !Array.isArray(data.usedIds.medium) ||
      !Array.isArray(data.usedIds.hard)
    ) {
      return emptyHistory()
    }

    return {
      version: 1,
      recent: data.recent.filter(entry =>
        entry && typeof entry.id === 'string' &&
        ['easy', 'medium', 'hard'].includes(entry.difficulty) &&
        Array.isArray(entry.solution) && entry.solution.length > 0 &&
        entry.solution.every(word => typeof word === 'string'),
      ),
      usedIds: {
        easy: data.usedIds.easy.filter(id => typeof id === 'string'),
        medium: data.usedIds.medium.filter(id => typeof id === 'string'),
        hard: data.usedIds.hard.filter(id => typeof id === 'string'),
      },
    }
  } catch {
    return emptyHistory()
  }
}

export function saveHistory(
  history: GameHistory
): boolean {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(history)
    )

    return true
  } catch {
    return false
  }
}

function getEdges(words: string[]): string[] {
  return words.slice(0, -1).map(
    (word, index) =>
      JSON.stringify([word, words[index + 1]])
  )
}

function getSegments(words: string[]): string[] {
  return words.slice(0, -2).map(
    (_, index) =>
      JSON.stringify(words.slice(index, index + 3))
  )
}

function repetitionPenalty(
  puzzle: HistoryPuzzle,
  history: GameHistory
): number {

  let penalty = 0

  const edges = getEdges(puzzle.solution)
  const segments = getSegments(puzzle.solution)

  // Starting-word repetition
  for (const entry of history.recent.slice(
    0, START_COOLDOWN
  )) {
    if (entry.solution[0] === puzzle.solution[0]) {
      penalty += 15
    }
  }

  // Two-word repetition
  for (const entry of history.recent.slice(
    0, EDGE_COOLDOWN
  )) {
    const recentEdges = new Set(
      getEdges(entry.solution)
    )

    for (const edge of edges) {
      if (recentEdges.has(edge)) {
        penalty += 25
      }
    }
  }

  // Three-word repetition
  for (const entry of history.recent.slice(
    0, SEGMENT_COOLDOWN
  )) {
    const recentSegments = new Set(
      getSegments(entry.solution)
    )

    for (const segment of segments) {
      if (recentSegments.has(segment)) {
        penalty += 50
      }
    }
  }

  // Avoid recently played full puzzles.
  history.recent.slice(0, 20).forEach(
    (entry, index) => {
      if (entry.id === puzzle.id) {
        penalty += (20 - index) * 10
      }
    }
  )

  return penalty
}

export function selectNextPuzzle<
  T extends HistoryPuzzle
>(
  available: T[],
  difficulty: Difficulty,
  history: GameHistory,
  lowerLevelChains?: ReadonlySet<string>,
): {
  puzzle: T
  history: GameHistory
} {

  const difficultyPool = available.filter(
    puzzle => puzzle.difficulty === difficulty
  )

  if (difficultyPool.length === 0) {
    throw new Error('No puzzles available.')
  }

  const used = new Set(
    history.usedIds[difficulty]
  )

  let candidates = difficultyPool.filter(
    puzzle => !used.has(puzzle.id)
  )

  const resetCycle = candidates.length === 0

  if (resetCycle) {
    candidates = [...difficultyPool]
  }

  const lastPuzzle = history.recent[0]

  // Never repeat the immediately previous
  // puzzle when another option exists.
  if (candidates.length > 1 && lastPuzzle) {
    candidates = candidates.filter(
      puzzle => puzzle.id !== lastPuzzle.id
    )
  }

  const recentSolutions = useDiversity ? history.recent.slice(0, 15).map(entry => entry.solution) : []
  const recentFamily = (puzzle: T) => recentSolutions.slice(0, 4).some(chain =>
    puzzleOverlap(puzzle.solution, chain).family,
  )
  if (useDiversity && !resetCycle && candidates.every(recentFamily)) {
    // Delay a family collision when a previously seen but currently distant puzzle is available.
    const distant = difficultyPool.filter(puzzle => !recentFamily(puzzle))
    if (distant.length) candidates = distant
  }
  const ranked = candidates.map(puzzle => ({
    puzzle,
    penalty: useDiversity
      ? playtestDiversityPenalty(puzzle.solution, recentSolutions) +
        (lowerLevelChains ? shorterChainPenalty(puzzle.solution, lowerLevelChains) : 0)
      : repetitionPenalty(puzzle, history),
  }))

  const bestPenalty = Math.min(
    ...ranked.map(item => item.penalty)
  )

  const bestCandidates = ranked.filter(
    item => item.penalty === bestPenalty
  )

  const selected = bestCandidates[
    Math.floor(Math.random() * bestCandidates.length)
  ].puzzle

  const updatedHistory: GameHistory = {
    version: 1,

    recent: [
      {
        id: selected.id,
        difficulty: selected.difficulty,
        solution: [...selected.solution],
        playedAt: new Date().toISOString(),
      },
      ...history.recent,
    ].slice(0, MAX_HISTORY),

    usedIds: {
      ...history.usedIds,

      [difficulty]: resetCycle
        ? [selected.id]
        : useDiversity && used.has(selected.id) ? history.usedIds[difficulty] : [
            ...history.usedIds[difficulty],
            selected.id,
          ],
    },
  }

  return {
    puzzle: selected,
    history: updatedHistory,
  }
}

export function clearHistory(): boolean {
  try {
    localStorage.removeItem(STORAGE_KEY)
    return true
  } catch {
    return false
  }
}
