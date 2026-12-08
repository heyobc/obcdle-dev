import type { Difficulty } from './answerEngine'
import type { GameMode } from './gameSession'
import type { SavedGame } from './gameStorage'

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Kolay',
  medium: 'Orta',
  hard: 'Zor',
}

export function getResultMetrics(game: SavedGame) {
  const totalWords = Math.max(0, game.currentSolution.length - 1)
  return {
    totalWords,
    solvedWords: Math.max(0, Math.min(game.activeRow - 1, totalWords)),
    mistakeLimit: game.puzzle.mistake_limit,
    remainingLives: Math.max(0, game.puzzle.mistake_limit - game.mistakes),
  }
}

interface ResultShareInput extends ReturnType<typeof getResultMetrics> {
  mode: GameMode
  difficulty: Difficulty
  dailyNumber: number | null
}

export function formatResultShare({
  mode,
  difficulty,
  dailyNumber,
  solvedWords,
  totalWords,
  remainingLives,
  mistakeLimit,
}: ResultShareInput): string {
  const title = 'obcdle. | Kelime Zinciri'
  const modeLabel = mode === 'daily'
    ? 'Günlük Bulmaca'
    : `${mode === 'classic' ? 'Klasik' : 'Sınırsız'} · ${DIFFICULTY_LABELS[difficulty]}`

  return [
    mode === 'daily' && dailyNumber !== null ? `${title} #${dailyNumber}` : title,
    modeLabel,
    '🟪'.repeat(solvedWords) + '⬛'.repeat(totalWords - solvedWords),
    `♥ ${remainingLives}/${mistakeLimit} can`,
    `${solvedWords}/${totalWords} kelime`,
  ].join('\n')
}
