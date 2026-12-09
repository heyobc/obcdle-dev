import { BOARD_COUNT, getOutcome, GUESS_LIMITS, type Difficulty } from './engine'
import { istanbulDate, slotDifficulty, type Mode, type Slot } from './modes'
import { slotKey, type Round } from './storage'

export const modeNames = { classic: 'Klasik', unlimited: 'Sınırsız', daily: 'Günlük' } as const
export const difficultyNames = { easy: 'Kolay', medium: 'Orta', hard: 'Zor' } as const

export type Result = {
  id: string
  mode: Mode
  difficulty: Difficulty
  date: string | null
  won: boolean
  used: number
  solvedAt: (number | null)[]
  finishedAt: number | null
  durationMs: number | null
}

export function getResult(slot: Slot, round: Round): Result | null {
  const difficulty = slotDifficulty(slot)
  const outcome = getOutcome(round.game, difficulty)
  if (outcome === 'playing') return null
  const date = slot.mode === 'daily' ? slot.date : null
  return {
    id: date ? `daily:${date}` : round.id ?? JSON.stringify([slotKey(slot), round.game.targets, round.game.guesses]),
    mode: slot.mode,
    difficulty,
    date,
    won: outcome === 'won',
    used: round.game.guesses.length,
    solvedAt: round.game.targets.map(word => {
      const index = round.game.guesses.indexOf(word)
      return index === -1 ? null : index + 1
    }),
    finishedAt: round.finishedAt ?? null,
    durationMs: round.startedAt !== undefined && round.finishedAt !== undefined
      ? Math.max(0, round.finishedAt - round.startedAt) : null,
  }
}

const cheers = ['Sekiz kelime de teslim oldu.', 'Klavye bugün fazla mesai yaptı.', 'Sekiz tahta, sıfır firari.']
const consolation = ['Kelimeler bu tur saklambaçta iyiydi.', 'Bugün klavyenin de bir bildiği vardır.', 'Bazı kelimeler sonuna kadar direndi.']

export function resultMessage(result: Result) {
  const messages = result.won ? cheers : consolation
  let hash = 0
  for (const char of result.id) hash = (Math.imul(hash, 31) + char.codePointAt(0)!) >>> 0
  return messages[hash % messages.length]
}

export const dayMs = 86_400_000

export function formatShare(result: Pick<Result, 'mode' | 'difficulty' | 'date' | 'solvedAt' | 'used'>, releaseStart?: string) {
  const day = result.date && releaseStart ? (Date.parse(result.date) - Date.parse(releaseStart)) / dayMs + 1 : 0
  const mode = result.mode === 'daily' && day > 0 ? `Günlük #${day}` : modeNames[result.mode]
  const boards = result.solvedAt.map(index => index === null ? '⬜··' : `🟩${String(index).padStart(2, '0')}`)
  const solved = result.solvedAt.filter(index => index !== null).length
  return [
    'OBCDLE — Sekizle', `${mode} · ${difficultyNames[result.difficulty]}`, '',
    boards.slice(0, 4).join(' '), boards.slice(4).join(' '), '',
    `${solved}/${BOARD_COUNT} kelime · ${result.used}/${GUESS_LIMITS[result.difficulty]} tahmin`,
    'https://heyobc.github.io/obcdle/',
  ].join('\n')
}

export function nextIstanbulDay(now: number) {
  const date = istanbulDate(new Date(now))
  let start = now
  let end = now + 36 * 3600_000
  while (end - start > 1) {
    const middle = Math.floor((start + end) / 2)
    if (istanbulDate(new Date(middle)) === date) start = middle
    else end = middle
  }
  return end
}
