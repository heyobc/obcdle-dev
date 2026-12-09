import { isOriginal, isPlaytest } from './playtest'

export type Difficulty =
  | 'easy'
  | 'medium'
  | 'hard'

export type WordGraph =
  Record<string, string[]>

interface AnswerGraphData {
  version: number
  trusted: WordGraph
  candidates: WordGraph
}

export interface WordClue {
  firstLetter: string
  length: number | null
}

export type AnswerStatus =
  | 'correct'
  | 'alternative'
  | 'dead_end'
  | 'unverified'
  | 'unknown'
  | 'invalid'
  | 'invalid_clue'
  | 'repeated_word'
  | 'search_limit'

export interface AnswerResult {
  status: AnswerStatus
  solution: string[] | null
}

// ==========================================
// LOAD ANSWER GRAPH
// ==========================================

const graphFiles = import.meta.glob<string>(
  '../../../data/processed/answer_graph.json',
  {
    eager: true,
    query: '?raw',
    import: 'default',
  }
)

const productionGraphFiles = import.meta.glob<string>(
  '../../../data/processed/answer_graph.json',
  { eager: true, query: '?raw', import: 'default' },
)

function isWordGraph(value: unknown): value is WordGraph {
  return !!value && typeof value === 'object' && !Array.isArray(value) &&
    Object.values(value).every(words =>
      Array.isArray(words) && words.every(word => typeof word === 'string'),
    )
}

function loadAnswerGraph(rawGraph: string | undefined): AnswerGraphData {
  if (rawGraph) {
    try {
      const data = JSON.parse(rawGraph) as Partial<AnswerGraphData> | null
      if (data?.version === 1 && isWordGraph(data.trusted) && isWordGraph(data.candidates)) {
        return { version: 1, trusted: data.trusted, candidates: data.candidates }
      }
    } catch {
      // Unavailable game data is handled by the game screen.
    }
  }

  return { version: 1, trusted: {}, candidates: {} }
}

const answerGraph = loadAnswerGraph(Object.values(graphFiles)[0])
const dailyGraph = isPlaytest && !isOriginal ? loadAnswerGraph(Object.values(productionGraphFiles)[0]) : answerGraph

const trustedGraph = answerGraph.trusted
const candidateGraph = answerGraph.candidates

const SEARCH_BUDGET = 20000

// ==========================================
// NORMALIZATION
// ==========================================

export function normalizeAnswer(
  word: string
): string {

  return word
    .normalize('NFC')
    .toLocaleLowerCase('tr-TR')
    .trim()
}

function isValidAnswer(
  word: string
): boolean {

  return /^[abcçdefgğhıijklmnoöprsştuüvyz]+$/
    .test(word)
}

// ==========================================
// CLUE GENERATION
// ==========================================

export function createClues(
  solution: string[],
  difficulty: Difficulty
): WordClue[] {

  return solution.map(word => ({
    firstLetter: word[0],

    length:
      difficulty === 'hard'
        ? null
        : word.length,
  }))
}

export function matchesClue(
  word: string,
  clue: WordClue
): boolean {

  if (word[0] !== clue.firstLetter) {
    return false
  }

  if (
    clue.length !== null &&
    word.length !== clue.length
  ) {
    return false
  }

  return true
}

// ==========================================
// RELATION VALIDATION
// ==========================================

export function hasTrustedRelation(
  first: string,
  second: string
): boolean {

  return (
    trustedGraph[first] ?? []
  ).includes(second)
}

export function isTrustedChain(value: unknown, expectedLength: number, daily = false): value is string[] {
  const graph = daily ? dailyGraph.trusted : trustedGraph
  return Array.isArray(value) &&
    value.length === expectedLength &&
    value.every(word =>
      typeof word === 'string' && word.length >= 2 && word.length <= 12 && isValidAnswer(word),
    ) &&
    new Set(value).size === value.length &&
    value.slice(0, -1).every((word, index) => graph[word]?.includes(value[index + 1]))
}

export function hasCandidateRelation(
  first: string,
  second: string
): boolean {

  return (
    candidateGraph[first] ?? []
  ).includes(second)
}

// ==========================================
// DEPTH-FIRST SEARCH
// ==========================================

interface SearchResult {
  path: string[] | null
  limitReached: boolean
}

export function findContinuation(
  prefix: string[],
  clues: WordClue[],
  graph: WordGraph = trustedGraph
): SearchResult {

  const path = [...prefix]
  const visited = new Set(prefix)

  let budget = SEARCH_BUDGET
  let limitReached = false

  function dfs(): string[] | null {

    if (path.length === clues.length) {
      return [...path]
    }

    if (budget <= 0) {

      limitReached = true

      return null
    }

    budget -= 1

    const previous = path[
      path.length - 1
    ]

    const clue = clues[path.length]

    const neighbors =
      graph[previous] ?? []

    for (const next of neighbors) {

      if (visited.has(next)) {
        continue
      }

      if (!matchesClue(next, clue)) {
        continue
      }

      path.push(next)
      visited.add(next)

      const result = dfs()

      if (result) {
        return result
      }

      path.pop()
      visited.delete(next)

      if (limitReached) {
        return null
      }
    }

    return null
  }

  return {
    path: dfs(),
    limitReached,
  }
}

// ==========================================
// ALTERNATIVE ANSWER VALIDATION
// ==========================================

interface EvaluateAnswerOptions {

  answer: string

  activeRow: number

  currentSolution: string[]

  clues: WordClue[]

  fixedPrefix: string
  daily?: boolean
}

export function evaluateAnswer({
  answer,
  activeRow,
  currentSolution,
  clues,
  fixedPrefix,
  daily = false,
}: EvaluateAnswerOptions): AnswerResult {

  const word = normalizeAnswer(answer)

  if (
    activeRow <= 0 ||
    activeRow >= currentSolution.length ||
    clues.length !== currentSolution.length ||
    !isValidAnswer(word)
  ) {
    return {
      status: 'invalid',
      solution: null,
    }
  }

  // Preserve original clue and revealed hints.

  if (
    !matchesClue(
      word,
      clues[activeRow]
    ) ||
    !word.startsWith(fixedPrefix)
  ) {
    return {
      status: 'invalid_clue',
      solution: null,
    }
  }

  const solvedWords = currentSolution.slice(
    0,
    activeRow
  )

  // Prevent repeated words.

  if (solvedWords.includes(word)) {

    return {
      status: 'repeated_word',
      solution: null,
    }
  }

  const previousWord = solvedWords[solvedWords.length - 1]
  const graph = daily ? dailyGraph : answerGraph
  const trusted = graph.trusted[previousWord]?.includes(word)

  // A stale experimental solution must not bypass the reviewed graph.
  if (word === currentSolution[activeRow] && (!isPlaytest || (daily && !isOriginal) || trusted)) {
    return { status: 'correct', solution: [...currentSolution] }
  }

  if (!trusted) {
    if (graph.candidates[previousWord]?.includes(word)) {

      return {
        status: 'unverified',
        solution: null,
      }
    }

    return {
      status: 'unknown',
      solution: null,
    }
  }

  // Search for a complete alternative path.

  const prefix = [
    ...solvedWords,
    word,
  ]

  const continuation = findContinuation(
    prefix,
    clues,
    graph.trusted
  )

  if (continuation.path) {

    return {
      status: 'alternative',
      solution: continuation.path,
    }
  }

  if (continuation.limitReached) {

    return {
      status: 'search_limit',
      solution: null,
    }
  }

  return {
    status: 'dead_end',
    solution: null,
  }
}

// ==========================================
// ENGINE STATISTICS
// ==========================================

export function getAnswerGraphStats() {

  return {
    trustedRelations: Object.values(
      trustedGraph
    ).reduce(
      (total, neighbors) =>
        total + neighbors.length,
      0
    ),

    candidateRelations: Object.values(
      candidateGraph
    ).reduce(
      (total, neighbors) =>
        total + neighbors.length,
      0
    ),
  }
}

export function getTrustedGraph(): WordGraph {
  return Object.fromEntries(
    Object.entries(trustedGraph).map(
      ([word, neighbors]) => [
        word,
        [...neighbors],
      ]
    )
  )
}