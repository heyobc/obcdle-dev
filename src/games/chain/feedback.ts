import { chainStorageKey } from './playtest'

export type Vote = 'like' | 'dislike'

export interface FeedbackPuzzle {
  id: string
  difficulty: 'easy' | 'medium' | 'hard'
  solution: string[]
}

export interface PuzzleVote {
  puzzleId: string
  difficulty: string
  solution: string[]
  vote: Vote
  updatedAt: string
}

export interface RelationVote {
  first: string
  second: string
  vote: Vote
  updatedAt: string
}

export interface FeedbackData {
  version: number
  puzzleVotes: Record<string, PuzzleVote>
  relationVotes: Record<string, RelationVote>
}

const STORAGE_KEY = chainStorageKey('obcdle_chain_feedback_v1')

function emptyFeedback(): FeedbackData {
  return {
    version: 1,
    puzzleVotes: {},
    relationVotes: {},
  }
}

// Load previously saved feedback.

export function loadFeedback(): FeedbackData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)

    if (!raw) {
      return emptyFeedback()
    }

    const data = JSON.parse(raw) as Partial<FeedbackData> | null
    if (data?.version !== 1) return emptyFeedback()

    const puzzleVotes = Object.fromEntries(
      Object.entries(data.puzzleVotes ?? {}).filter(([, item]) =>
        item && (item.vote === 'like' || item.vote === 'dislike') &&
        Array.isArray(item.solution) && item.solution.every(word => typeof word === 'string'),
      ),
    )
    const relationVotes = Object.fromEntries(
      Object.entries(data.relationVotes ?? {}).filter(([, item]) =>
        item && (item.vote === 'like' || item.vote === 'dislike') &&
        typeof item.first === 'string' && typeof item.second === 'string',
      ),
    )

    return { version: 1, puzzleVotes, relationVotes }
  } catch {
    return emptyFeedback()
  }
}

// Save feedback permanently in the browser.

export function saveFeedback(
  data: FeedbackData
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

// Generate a stable directed relation key.

export function relationKey(
  first: string,
  second: string
): string {
  return JSON.stringify([
    first.normalize('NFC').toLocaleLowerCase('tr-TR'),
    second.normalize('NFC').toLocaleLowerCase('tr-TR'),
  ])
}

// Add, change or remove a puzzle vote.

export function togglePuzzleVote(
  data: FeedbackData,
  puzzle: FeedbackPuzzle,
  vote: Vote
): FeedbackData {

  const puzzleVotes = {
    ...data.puzzleVotes,
  }

  const existing = puzzleVotes[puzzle.id]

  if (existing?.vote === vote) {

    delete puzzleVotes[puzzle.id]

  } else {

    puzzleVotes[puzzle.id] = {
      puzzleId: puzzle.id,
      difficulty: puzzle.difficulty,
      solution: [...puzzle.solution],
      vote,
      updatedAt: new Date().toISOString(),
    }
  }

  return {
    ...data,
    puzzleVotes,
  }
}

// Add, change or remove a relation vote.

export function toggleRelationVote(
  data: FeedbackData,
  first: string,
  second: string,
  vote: Vote
): FeedbackData {

  const key = relationKey(first, second)

  const relationVotes = {
    ...data.relationVotes,
  }

  const existing = relationVotes[key]

  if (existing?.vote === vote) {

    delete relationVotes[key]

  } else {

    relationVotes[key] = {
      first,
      second,
      vote,
      updatedAt: new Date().toISOString(),
    }
  }

  return {
    ...data,
    relationVotes,
  }
}

// Feedback statistics.

export function getFeedbackStats(
  data: FeedbackData
) {

  const puzzleVotes = Object.values(
    data.puzzleVotes
  )

  const relationVotes = Object.values(
    data.relationVotes
  )

  return {
    likedPuzzles: puzzleVotes.filter(
      item => item.vote === 'like'
    ).length,

    dislikedPuzzles: puzzleVotes.filter(
      item => item.vote === 'dislike'
    ).length,

    likedRelations: relationVotes.filter(
      item => item.vote === 'like'
    ).length,

    dislikedRelations: relationVotes.filter(
      item => item.vote === 'dislike'
    ).length,
  }
}

// Export feedback for the Python quality engine.

export function exportFeedback(
  data: FeedbackData
) {

  const payload = {
    version: data.version,
    exportedAt: new Date().toISOString(),
    statistics: getFeedbackStats(data),
    puzzleVotes: Object.values(
      data.puzzleVotes
    ),
    relationVotes: Object.values(
      data.relationVotes
    ),
  }

  const blob = new Blob(
    [JSON.stringify(payload, null, 2)],
    { type: 'application/json' }
  )

  const url = URL.createObjectURL(blob)

  const link = document.createElement('a')

  link.href = url

  link.download = 'obcdle-feedback.json'

  document.body.appendChild(link)

  link.click()

  link.remove()

  window.setTimeout(() => {
    URL.revokeObjectURL(url)
  }, 1000)
}
