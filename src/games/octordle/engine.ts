export const WORD_LENGTH = 5
export const BOARD_COUNT = 8
export const GUESS_LIMITS = { easy: 15, medium: 13, hard: 11 } as const
export type Difficulty = keyof typeof GUESS_LIMITS

export type LetterState = 'correct' | 'present' | 'absent'

export function normalizeWord(value: string) {
  return value.trim().normalize('NFC').toLocaleLowerCase('tr-TR').normalize('NFC')
}

export function isTurkishWord(word: string) {
  return /^[abcçdefgğhıijklmnoöprsştuüvyz]{5}$/.test(word)
}

export function evaluateLetters(guess: string, target: string): LetterState[] {
  const letters = [...normalizeWord(guess)]
  const hidden = [...normalizeWord(target)]
  const remaining = new Map<string, number>()
  const states = letters.map<LetterState>((letter, index) => {
    if (letter === hidden[index]) return 'correct'
    const available = hidden[index]
    if (available) remaining.set(available, (remaining.get(available) ?? 0) + 1)
    return 'absent'
  })

  letters.forEach((letter, index) => {
    const count = remaining.get(letter) ?? 0
    if (states[index] !== 'correct' && count > 0) {
      states[index] = 'present'
      remaining.set(letter, count - 1)
    }
  })
  return states
}

export function selectTargets(words: readonly string[], random = Math.random) {
  const available = [...new Set(words.map(normalizeWord).filter(isTurkishWord))]
  if (available.length < BOARD_COUNT) throw new RangeError('Not enough distinct targets')
  for (let index = 0; index < BOARD_COUNT; index++) {
    const next = index + Math.floor(random() * (available.length - index))
    const selected = available[next]
    available[next] = available[index]
    available[index] = selected
  }
  return available.slice(0, BOARD_COUNT)
}

export type Game = { targets: string[]; guesses: string[] }

export function getBoards(game: Game) {
  return game.targets.map(target => {
    const solvedAt = game.guesses.indexOf(target)
    const solved = solvedAt >= 0
    const attempts = solved ? game.guesses.slice(0, solvedAt + 1) : game.guesses
    return { solved, solvedAt, rows: attempts.map(word => ({ word, states: evaluateLetters(word, target) })) }
  })
}

export function getOutcome(game: Game, difficulty: Difficulty = "medium") {
  if (game.targets.every(target => game.guesses.includes(target))) return 'won'
  return game.guesses.length >= GUESS_LIMITS[difficulty] ? 'lost' : 'playing'
}

export function submitGuess(game: Game, input: string, vocabulary: ReadonlySet<string>, difficulty: Difficulty = "medium"): {
  status: 'finished' | 'length' | 'unknown' | 'duplicate' | 'accepted'
  game: Game
} {
  const word = normalizeWord(input)
  if (getOutcome(game, difficulty) !== 'playing') return { status: 'finished', game }
  if (!isTurkishWord(word)) return { status: 'length', game }
  if (!vocabulary.has(word)) return { status: 'unknown', game }
  if (game.guesses.includes(word)) return { status: 'duplicate', game }
  return { status: 'accepted', game: { ...game, guesses: [...game.guesses, word] } }
}

export function getKeyStates(rows: ReturnType<typeof getBoards>[number]['rows']) {
  const rank = { absent: 0, present: 1, correct: 2 }
  const keys = new Map<string, LetterState>()
  for (const row of rows) {
    row.states.forEach((state, index) => {
      const letter = row.word[index]
      const previous = keys.get(letter)
      if (previous === undefined || rank[state] > rank[previous]) keys.set(letter, state)
    })
  }
  return keys
}
