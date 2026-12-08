
import {
  getTrustedGraph,
  type Difficulty,
  type WordGraph,
} from './answerEngine'

import {
  loadFeedback,
} from './feedback'

// ==========================================
// TYPES
// ==========================================

export interface GeneratedPuzzle {
  id: string
  difficulty: Difficulty
  solution: string[]
  mistake_limit: number
  review_status: string
  source: string
}

interface GenerationOptions {
  difficulty: Difficulty
  previousSolutions?: string[][]
  excludedSolutions?: string[][]
}

interface GenerationCandidate {
  solution: string[]
  score: number
}

// ==========================================
// CONFIGURATION
// ==========================================

const CHAIN_LENGTHS = {
  easy: 4,
  medium: 5,
  hard: 6,
}

const SEARCH_BUDGET = 15000

const MAX_CANDIDATES = 500

const MAX_PATHS_PER_START = 25

const LIKE_BONUS = 25

const REPEATED_EDGE_PENALTY = 12

const REPEATED_SEGMENT_PENALTY = 30

const REPEATED_START_PENALTY = 15

// ==========================================
// UTILITIES
// ==========================================

function edgeKey(
  first: string,
  second: string
): string {
  return JSON.stringify([
    first,
    second,
  ])
}

function chainKey(
  chain: string[]
): string {
  return JSON.stringify(chain)
}

function getEdges(
  chain: string[]
): string[] {

  return chain.slice(0, -1).map(
    (word, index) =>
      edgeKey(
        word,
        chain[index + 1]
      )
  )
}

function getSegments(
  chain: string[]
): string[] {

  return chain.slice(0, -2).map(
    (_, index) =>
      JSON.stringify(
        chain.slice(index, index + 3)
      )
  )
}

function shuffle<T>(
  values: T[]
): T[] {

  const result = [...values]

  for (
    let index = result.length - 1;
    index > 0;
    index--
  ) {

    const randomIndex = Math.floor(
      Math.random() * (index + 1)
    )

    ;[
      result[index],
      result[randomIndex],
    ] = [
      result[randomIndex],
      result[index],
    ]
  }

  return result
}

function increment(
  map: Map<string, number>,
  key: string
) {

  map.set(
    key,
    (map.get(key) ?? 0) + 1
  )
}

// ==========================================
// FEEDBACK
// ==========================================

function getFeedbackPreferences() {

  const feedback = loadFeedback()

  const liked = new Set<string>()

  const disliked = new Set<string>()

  const dislikedChains =
    new Set<string>()

  for (
    const relation of Object.values(
      feedback.relationVotes
    )
  ) {

    const key = edgeKey(
      relation.first,
      relation.second
    )

    if (relation.vote === 'like') {

      liked.add(key)

    } else if (
      relation.vote === 'dislike'
    ) {

      disliked.add(key)
    }
  }

  for (
    const puzzle of Object.values(
      feedback.puzzleVotes
    )
  ) {

    if (puzzle.vote === 'dislike') {

      dislikedChains.add(
        chainKey(puzzle.solution)
      )

    } else if (
      puzzle.vote === 'like'
    ) {

      for (
        const edge of getEdges(
          puzzle.solution
        )
      ) {
        liked.add(edge)
      }
    }
  }

  // Explicit dislikes override likes.

  for (const edge of disliked) {
    liked.delete(edge)
  }

  return {
    liked,
    disliked,
    dislikedChains,
  }
}

// ==========================================
// FILTER GRAPH
// ==========================================

function filterGraph(
  graph: WordGraph,
  disliked: Set<string>
): WordGraph {

  const result: WordGraph = {}

  for (
    const [first, neighbors]
    of Object.entries(graph)
  ) {

    const allowed = neighbors.filter(
      second =>
        first !== second &&
        !disliked.has(
          edgeKey(first, second)
        )
    )

    if (allowed.length) {
      result[first] = allowed
    }
  }

  return result
}

// ==========================================
// HISTORY ANALYSIS
// ==========================================

function analyzeHistory(
  previousSolutions: string[][]
) {

  const edges =
    new Map<string, number>()

  const segments =
    new Map<string, number>()

  const starts =
    new Map<string, number>()

  const recent = previousSolutions.slice(
    0,
    20
  )

  for (const chain of recent) {

    if (chain.length) {
      increment(starts, chain[0])
    }

    for (const edge of getEdges(chain)) {
      increment(edges, edge)
    }

    for (
      const segment of getSegments(chain)
    ) {
      increment(segments, segment)
    }
  }

  return {
    edges,
    segments,
    starts,
  }
}

// ==========================================
// PUZZLE SCORING
// ==========================================

function calculateScore(
  chain: string[],
  liked: Set<string>,
  history: ReturnType<
    typeof analyzeHistory
  >
): number {

  let score = 100

  for (const edge of getEdges(chain)) {

    if (liked.has(edge)) {
      score += LIKE_BONUS
    }

    score -= (
      history.edges.get(edge) ?? 0
    ) * REPEATED_EDGE_PENALTY
  }

  for (
    const segment of getSegments(chain)
  ) {

    score -= (
      history.segments.get(segment) ?? 0
    ) * REPEATED_SEGMENT_PENALTY
  }

  score -= (
    history.starts.get(chain[0]) ?? 0
  ) * REPEATED_START_PENALTY

  // Prevent deterministic selection
  // between similarly scored chains.

  score += Math.random() * 8

  return score
}

// ==========================================
// GENERATE CANDIDATES
// ==========================================

export function generateDynamicPuzzle({
  difficulty,
  previousSolutions = [],
  excludedSolutions = [],
}: GenerationOptions): GeneratedPuzzle | null {

  const targetLength =
    CHAIN_LENGTHS[difficulty]

  const preferences =
    getFeedbackPreferences()

  const graph = filterGraph(
    getTrustedGraph(),
    preferences.disliked
  )

  const history = analyzeHistory(
    previousSolutions
  )

  const excluded = new Set([
    ...previousSolutions.map(chainKey),

    ...excludedSolutions.map(chainKey),

    ...preferences.dislikedChains,
  ])

  const candidates:
    GenerationCandidate[] = []

  const seen = new Set<string>()

  let budget = SEARCH_BUDGET

  const startingWords = shuffle(
    Object.keys(graph)
  )

  for (const start of startingWords) {

    if (
      budget <= 0 ||
      candidates.length >= MAX_CANDIDATES
    ) {
      break
    }

    let pathsFromStart = 0

    const path = [start]

    const visited = new Set([start])

    function dfs() {

      if (
        budget <= 0 ||
        candidates.length >= MAX_CANDIDATES ||
        pathsFromStart >= MAX_PATHS_PER_START
      ) {
        return
      }

      budget--

      if (path.length === targetLength) {

        pathsFromStart++

        const key = chainKey(path)

        if (
          excluded.has(key) ||
          seen.has(key)
        ) {
          return
        }

        seen.add(key)

        candidates.push({
          solution: [...path],

          score: calculateScore(
            path,
            preferences.liked,
            history
          ),
        })

        return
      }

      const previous =
        path[path.length - 1]

      const neighbors = shuffle(
        graph[previous] ?? []
      )

      for (const next of neighbors) {

        if (visited.has(next)) {
          continue
        }

        path.push(next)
        visited.add(next)

        dfs()

        path.pop()
        visited.delete(next)

        if (
          budget <= 0 ||
          candidates.length >= MAX_CANDIDATES ||
          pathsFromStart >= MAX_PATHS_PER_START
        ) {
          break
        }
      }
    }

    dfs()
  }

  if (!candidates.length) {
    return null
  }

  candidates.sort(
    (first, second) =>
      second.score - first.score
  )

  const selected = candidates[0]

  return {
    id: `dynamic:${difficulty}:${selected.solution.join('|')}`,

    difficulty,

    solution: selected.solution,

    mistake_limit: 6,

    review_status: 'approved',

    source: 'dynamic_generation',
  }
}
