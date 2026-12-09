import { isOriginal, isPlaytest } from './playtest'

import {
  useEffect,
  useRef,
  useState,
} from 'react'

import AnswerReportButton from './AnswerReportButton'
import ChainHelpDialog from './ChainHelpDialog'
import GameResult from './GameResult'
import { DIFFICULTY_LABELS } from './gameResults'
import './ChainGame.css'
import FeedbackPanel from './FeedbackPanel'

import type { AnswerReportInput } from './answerReports'
import { recordCompletedGame } from './statistics'

import {
  loadHistory,
  saveHistory,
} from './history'

import {
  createGameSession,
  loadGameMode,
  saveGameMode,
  type GameMode,
  type SessionPuzzle,
} from './gameSession'

import {
  createClues,
  evaluateAnswer,
  type Difficulty,
} from './answerEngine'

import {
  createSavedGame,
  isPlayablePuzzle,
  loadSavedGame,
  saveGame,
  loadActiveSlot,
  saveActiveSlot,
  migrateLegacySave,
  type SavedGame,
  type MessageType,
} from './gameStorage'

import {
  getDailyDate,
  getDailyPuzzle,
  getDailyPuzzleDate,
  getDailyNumber,
} from './dailyChallenge'

// ==========================================
// LOAD PUZZLES
// ==========================================

const dataFiles = import.meta.glob<string>(
  '../../../data/processed/puzzles_playable.json',
  {
    eager: true,
    query: '?raw',
    import: 'default',
  }
)

const productionDataFiles = import.meta.glob<string>(
  '../../../data/processed/puzzles_playable.json',
  { eager: true, query: '?raw', import: 'default' },
)

function loadPlayablePuzzles(rawData: string | undefined, daily = false): SessionPuzzle[] {
  if (!rawData) return []

  try {
    const data: unknown = JSON.parse(rawData)
    return Array.isArray(data) ? data.filter(value => isPlayablePuzzle(value, daily)) : []
  } catch {
    return []
  }
}

const puzzles = loadPlayablePuzzles(Object.values(dataFiles)[0])
const dailyPuzzles = isPlaytest && !isOriginal ? loadPlayablePuzzles(Object.values(productionDataFiles)[0], true) : puzzles

// ==========================================
// CONFIGURATION
// ==========================================

const KEYBOARD = [
  'ERTYUIOPĞÜ',
  'ASDFGHJKLŞİ',
  'ZCVBNMÖÇ',
]

const HINT_LIMITS = {
  easy: 2,
  medium: 0,
  hard: 0,
}

const GAME_MODES: {
  value: GameMode
  label: string
}[] = [
  { value: 'classic', label: 'Klasik' },
  { value: 'unlimited', label: 'Sınırsız' },
  { value: 'daily', label: 'Günlük' },
]

interface GameState {
  game: SavedGame
  history: ReturnType<typeof loadHistory>
}

// ==========================================
// WORD UTILITIES
// ==========================================

function normalizeWord(value: string) {
  return value
    .normalize('NFC')
    .toLocaleLowerCase('tr-TR')
    .replace(
      /[^abcçdefgğhıijklmnoöprsştuüvyz]/g,
      ''
    )
}

function uppercase(value: string) {
  return value.toLocaleUpperCase('tr-TR')
}

// ==========================================
// SAVE COMPATIBILITY
// ==========================================

function isCompatibleSave(
  saved: SavedGame,
  available: SessionPuzzle[]
): boolean {

  if (saved.source === 'dynamic') {
    return true
  }

  if (saved.mode === 'daily') {

    try {

      const date = getDailyPuzzleDate(saved.puzzle)

      if (!date || date !== getDailyDate()) {
        return false
      }

      const expected = getDailyPuzzle(available, date)

      return (
        saved.puzzle.id === expected.id &&
        saved.puzzle.mistake_limit === expected.mistake_limit &&
        JSON.stringify(saved.puzzle.solution) ===
          JSON.stringify(expected.solution)
      )

    } catch {
      return false
    }
  }

  return available.some(
    puzzle =>
      puzzle.id === saved.puzzle.id &&
      puzzle.difficulty === saved.puzzle.difficulty &&
      puzzle.mistake_limit === saved.puzzle.mistake_limit &&
      JSON.stringify(puzzle.solution) ===
        JSON.stringify(saved.puzzle.solution)
  )
}

// ==========================================
// OPEN GAME SLOT
// ==========================================

function openGameSlot(
  available: SessionPuzzle[],
  difficulty: Difficulty,
  mode: GameMode,
  history: ReturnType<typeof loadHistory>
): GameState {

  const pool = mode === 'daily' ? dailyPuzzles : available
  const targetDifficulty =
    mode === 'daily' ? 'medium' : difficulty

  const saved = loadSavedGame(mode, targetDifficulty)

  if (saved && isCompatibleSave(saved, pool)) {

    return {
      game: saved,
      history,
    }
  }

  const session = createGameSession({
    available: pool,
    difficulty: targetDifficulty,
    mode,
    history,
  })

  return {
    game: createSavedGame(session),
    history: session.history,
  }
}

// ==========================================
// INITIAL GAME
// ==========================================

function initializeGame(
  available: SessionPuzzle[],
  openDaily: boolean
): GameState {

  migrateLegacySave()

  const history = loadHistory()
  const activeSlot = loadActiveSlot()

  const defaultDifficulty =
    available.some(puzzle => puzzle.difficulty === 'easy')
      ? 'easy'
      : available[0].difficulty

  const difficulty =
    activeSlot &&
    available.some(
      puzzle =>
        puzzle.difficulty === activeSlot.difficulty
    )
      ? activeSlot.difficulty
      : defaultDifficulty

  const savedMode = activeSlot?.mode ?? loadGameMode()
  const mode = openDaily ? 'daily' : savedMode === 'daily' ? 'classic' : savedMode

  return openGameSlot(
    available,
    difficulty,
    mode,
    history
  )
}

// ==========================================
// MAIN GAME
// ==========================================

type GameMotion = { row: number; round: number } & (
  | { kind: 'answer' }
  | { kind: 'wrong'; lostLife?: number }
  | { kind: 'hint'; letter: number }
)

interface ChainGameProps {
  openDaily: boolean
  externalDialogOpen: boolean
  onOpenStatistics: (opener: HTMLButtonElement) => void
  onModeChange: (mode: GameMode) => void
}

function Game({
  available,
  openDaily,
  externalDialogOpen,
  onOpenStatistics,
  onModeChange,
}: ChainGameProps & { available: SessionPuzzle[] }) {

  const [state, setState] = useState<GameState>(
    () => initializeGame(available, openDaily)
  )

  const [round, setRound] = useState(0)
  const [answerReport, setAnswerReport] =
    useState<AnswerReportInput | null>(null)

  const [showHelp, setShowHelp] = useState(false)
  const [motion, setMotion] = useState<GameMotion | null>(null)
  const gameRef = useRef<HTMLElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const dialogOpen = externalDialogOpen || showHelp

  const { game, history } = state

  const {
    puzzle,
    mode,
    currentSolution,
    activeRow,
    mistakes,
    guess,
    hintsUsed,
    hintLetters,
    message,
    messageType,
  } = game

  const isDaily = mode === 'daily'
  const dailyAvailable = dailyPuzzles.some(item => item.difficulty === 'medium')

  const dailyDate = isDaily
    ? getDailyPuzzleDate(puzzle)
    : null

  const clues = createClues(
    puzzle.solution,
    puzzle.difficulty
  )

  const totalWords = currentSolution.length
  const won = activeRow >= totalWords
  const lost = mistakes >= puzzle.mistake_limit
  const finished = won || lost

  const hideLength = puzzle.difficulty === 'hard'

  const currentWord = finished
    ? ''
    : currentSolution[activeRow]

  const fixedPrefix = currentWord.slice(
    0,
    1 + hintLetters
  )

  const remainingLives = Math.max(
    0,
    puzzle.mistake_limit - mistakes
  )

  const hintsRemaining =
    HINT_LIMITS[puzzle.difficulty] - hintsUsed

  const solutionChanged = currentSolution.some(
    (word, index) => word !== puzzle.solution[index]
  )

  const feedbackPuzzle = {
    ...puzzle,

    id: solutionChanged
      ? `${puzzle.id}:alternative:${currentSolution.join('|')}`
      : puzzle.id,

    solution: currentSolution,
  }

  // ========================================
  // STATE UPDATE
  // ========================================

  function updateGame(
    updater: (previous: SavedGame) => SavedGame
  ) {

    setState(previous => ({
      ...previous,
      game: updater(previous.game),
    }))
  }

  // ========================================
  // AUTOMATIC SAVE
  // ========================================

  useEffect(() => {

    const gameSaved = saveGame(game)

    const slotSaved = saveActiveSlot(
      game.mode,
      game.puzzle.difficulty
    )

    if (!gameSaved || !slotSaved) {
      console.warn('Game could not be saved.')
    }

  }, [game])

  useEffect(() => {

    if (!saveHistory(history)) {
      console.warn('Game history could not be saved.')
    }

  }, [history])

  // ========================================
  // STATISTICS
  // ========================================

  useEffect(() => {

    if (!finished) return

    if (!recordCompletedGame(game)) {
      console.warn('Statistics could not be saved.')
    }

  }, [game, finished])

  // ========================================
  // DAILY MIDNIGHT UPDATE
  // ========================================

  useEffect(() => {

    if (!isDaily) return

    function checkDailyDate() {

      const today = getDailyDate()

      if (today === dailyDate) return

      setAnswerReport(null)

      if (!saveGame(game)) {
        console.warn('Previous daily game could not be saved.')
      }

      if (finished) {
        recordCompletedGame(game)
      }

      const nextState = openGameSlot(
        available,
        'medium',
        'daily',
        history
      )

      setState(nextState)

      setRound(previous => previous + 1)
    }

    const interval = window.setInterval(
      checkDailyDate,
      1000
    )

    window.addEventListener('focus', checkDailyDate)

    return () => {

      window.clearInterval(interval)

      window.removeEventListener(
        'focus',
        checkDailyDate
      )
    }

  }, [
    isDaily,
    dailyDate,
    game,
    history,
    available,
    finished,
  ])

  // ========================================
  // KEYBOARD FOCUS
  // ========================================

  useEffect(() => {

    if (!finished && !dialogOpen) {

      inputRef.current?.focus({
        preventScroll: true,
      })
    }

  }, [
    activeRow,
    puzzle.id,
    mode,
    finished,
    round,
    dialogOpen,
  ])

  useEffect(() => {

    function handlePageClick(event: MouseEvent) {

      if (finished || dialogOpen) return

      const target = event.target

      if (!(target instanceof Element)) return

      if (
        target.closest(
          'button, select, option, input, textarea, a, label, dialog, [contenteditable="true"]'
        )
      ) {
        return
      }

      inputRef.current?.focus({
        preventScroll: true,
      })
    }

    document.addEventListener(
      'click',
      handlePageClick
    )

    return () => {
      document.removeEventListener(
        'click',
        handlePageClick
      )
    }

  }, [finished, dialogOpen])

  // ========================================
  // INTERACTION ANIMATIONS
  // ========================================

  useEffect(() => {
    if (!motion || motion.round !== round || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const root = gameRef.current
    const row = root?.querySelector(`[data-row="${motion.row}"]`)
    const animations: Animation[] = []

    function animate(element: Element | null | undefined, frames: Keyframe[], duration: number) {
      if (element) animations.push(element.animate(frames, { duration, easing: 'ease-out' }))
    }

    if (motion.kind === 'hint') {
      animate(row?.querySelector(`[data-letter="${motion.letter}"]`), [
        { backgroundColor: 'var(--tile-hint-flash)', color: 'var(--tile-hint-flash-text)' },
        { backgroundColor: 'var(--tile-active)', color: 'var(--tile-hint-text)' },
      ], 250)
    } else if (motion.kind === 'wrong') {
      animate(row, [0, -3, 3, -2, 0].map(offset => ({ transform: `translateX(${offset}px)` })), 200)
      if (motion.lostLife !== undefined) {
        animate(root?.querySelector(`[data-life="${motion.lostLife}"]`), [
          { opacity: 0.35, transform: 'scale(0.8)' },
          { opacity: 1, transform: 'scale(1)' },
        ], 230)
      }
    } else {
      row?.querySelectorAll('.tile').forEach(tile => animate(tile, [
        { backgroundColor: 'var(--tile-solved-flash)' },
        { backgroundColor: 'var(--tile-solved)' },
      ], 220))
      if (won) {
        animate(root?.querySelector('.game-result'), [
          { opacity: 0.5, transform: 'translateY(4px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ], 260)
      }
    }

    return () => animations.forEach(animation => animation.cancel())
  }, [motion, round, won])

  useEffect(() => {
    if (finished && motion?.round === round) {
      gameRef.current?.querySelector<HTMLElement>('#game-result-title')?.focus()
    }
  }, [finished, motion, round])

  function notify(
    text: string,
    type: MessageType = 'normal',
    clearGuess = false
  ) {

    updateGame(previous => ({
      ...previous,
      message: text,
      messageType: type,
      guess: clearGuess ? '' : previous.guess,
    }))
  }

  // ========================================
  // SWITCH GAME SLOT
  // ========================================

  function switchGame(
    difficulty: Difficulty,
    nextMode: GameMode
  ) {

    const targetDifficulty =
      nextMode === 'daily' ? 'medium' : difficulty

    if (
      targetDifficulty === puzzle.difficulty &&
      nextMode === mode
    ) {
      return
    }

    if (
      !available.some(
        item => item.difficulty === targetDifficulty
      )
    ) {
      return
    }

    if (!saveGame(game)) {

      notify(
        'Oyun değiştirilemedi. Tekrar dene.',
        'warning'
      )

      return
    }

    if (finished) {
      recordCompletedGame(game)
    }

    const nextState = openGameSlot(
      available,
      targetDifficulty,
      nextMode,
      history
    )

    saveGameMode(nextMode)
    if (nextMode !== mode) onModeChange(nextMode)
    setAnswerReport(null)

    setState(nextState)

    setRound(previous => previous + 1)
  }

  // ========================================
  // NEW GAME
  // ========================================

  function newGame() {

    if (isDaily) return

    if (finished) {
      recordCompletedGame(game)
    }

    const session = createGameSession({
      available,
      difficulty: puzzle.difficulty,
      mode,
      history,
    })

    setAnswerReport(null)
    setState({
      game: createSavedGame(session),
      history: session.history,
    })

    setRound(previous => previous + 1)
  }

  // ========================================
  // INPUT SYSTEM
  // ========================================

  function updateGuess(value: string) {

    if (finished || dialogOpen) return

    const normalized = normalizeWord(value)

    const maximumLength = hideLength
      ? 30
      : Math.max(
          0,
          currentWord.length - fixedPrefix.length
        )

    const nextGuess = normalized.slice(0, maximumLength)
    if (nextGuess !== guess) setAnswerReport(null)

    updateGame(previous => ({
      ...previous,
      guess: nextGuess,
    }))
  }

  function pressKey(letter: string) {

    updateGuess(guess + letter)

    inputRef.current?.focus({
      preventScroll: true,
    })
  }

  function backspace() {

    updateGuess(guess.slice(0, -1))

    inputRef.current?.focus({
      preventScroll: true,
    })
  }

  // ========================================
  // HINT SYSTEM
  // ========================================

  function useHint() {

    if (
      finished ||
      dialogOpen ||
      hintsRemaining <= 0 ||
      fixedPrefix.length >= currentWord.length
    ) {
      return
    }

    setAnswerReport(null)
    setMotion({ kind: 'hint', row: activeRow, round, letter: hintLetters + 1 })
    updateGame(previous => ({
      ...previous,
      hintsUsed: previous.hintsUsed + 1,
      hintLetters: previous.hintLetters + 1,
      guess: '',
      message: 'Bir harf açıldı.',
      messageType: 'success',
    }))

    inputRef.current?.focus({
      preventScroll: true,
    })
  }

  // ========================================
  // WRONG ANSWER
  // ========================================

  function registerMistake(text: string) {

    updateGame(previous => ({
      ...previous,

      mistakes: Math.min(
        previous.mistakes + 1,
        previous.puzzle.mistake_limit
      ),

      guess: '',
      message: `${text} Bir can kaybettin.`,
      messageType: 'error',
    }))

    inputRef.current?.focus({
      preventScroll: true,
    })
  }

  // ========================================
  // ACCEPT ANSWER
  // ========================================

  function acceptAnswer(
    solution: string[],
    alternative: boolean
  ) {

    setMotion({ kind: 'answer', row: activeRow, round })
    updateGame(previous => {

      const nextRow = previous.activeRow + 1

      const completed = nextRow >= solution.length

      return {
        ...previous,
        currentSolution: [...solution],
        activeRow: nextRow,
        guess: '',
        hintLetters: 0,

        alternativeAnswers:
          previous.alternativeAnswers +
          (alternative ? 1 : 0),

        message: completed
          ? 'Zinciri tamamladın!'
          : alternative
            ? 'Alternatif cevap kabul edildi.'
            : 'Doğru! Sıradaki kelime.',

        messageType: 'success',
      }
    })
  }

  // ========================================
  // ANSWER ENGINE
  // ========================================

  function submitGuess() {

    if (finished || dialogOpen) return

    // Prevent submitting an expired daily puzzle.

    if (isDaily && dailyDate !== getDailyDate()) {
      return
    }

    const answer = normalizeWord(fixedPrefix + guess)

    if (
      !hideLength &&
      answer.length !== clues[activeRow].length
    ) {

      notify(
        'Kelimeyi tamamlamalısın.',
        'warning'
      )

      return
    }

    if (
      !guess &&
      fixedPrefix.length < currentWord.length
    ) {

      notify(
        'Bir tahmin yazmalısın.',
        'warning'
      )

      return
    }

    const result = evaluateAnswer({
      daily: isDaily,
      answer,
      activeRow,
      currentSolution,
      clues,
      fixedPrefix,
    })

    const { status } = result
    if (
      status === 'unknown' ||
      status === 'unverified' ||
      status === 'dead_end' ||
      status === 'search_limit'
    ) {
      setAnswerReport({
        previousWord: currentSolution[activeRow - 1],
        submittedWord: answer,
        expectedWord: currentWord,
        puzzleId: puzzle.id,
        difficulty: puzzle.difficulty,
        mode,
        solution: currentSolution,
        activeRow,
        reason: status,
      })
    } else {
      setAnswerReport(null)
    }

    if (status !== 'correct' && status !== 'alternative') {
      const losesLife = status === 'repeated_word' || status === 'unknown' || status === 'invalid'
      setMotion({
        kind: 'wrong',
        row: activeRow,
        round,
        lostLife: losesLife ? remainingLives - 1 : undefined,
      })
    }

    switch (status) {

      case 'correct':

        if (result.solution) {
          acceptAnswer(result.solution, false)
        }

        break

      case 'alternative':

        if (result.solution) {
          acceptAnswer(result.solution, true)
        }

        break

      case 'dead_end':

        notify(
          'Bağlantı geçerli, ama zincir tamamlanmıyor. Can kaybetmedin.',
          'warning',
          true
        )

        break

      case 'unverified':

        notify(
          'Bu bağlantı henüz doğrulanmadı. Can kaybetmedin.',
          'warning',
          true
        )

        break

      case 'invalid_clue':

        notify(
          'Tahmin ipucuna uymuyor.',
          'warning'
        )

        break

      case 'repeated_word':

        registerMistake(
          'Bu kelimeyi daha önce kullandın.'
        )

        break

      case 'search_limit':

        notify(
          'Bu zincir doğrulanamadı. Can kaybetmedin.',
          'warning',
          true
        )

        break

      case 'unknown':

        registerMistake(
          'Bu bağlantı kabul edilmedi.'
        )

        break

      case 'invalid':

        registerMistake('Geçersiz tahmin.')

        break
    }

    inputRef.current?.focus({
      preventScroll: true,
    })
  }

  // ========================================
  // GAME INTERFACE
  // ========================================

  return (
    <main className="game-container" ref={gameRef}>
      <header className="game-header">
        <div className="chain-title">
          <h1>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m10 13 4-4m-6 2-2 2a3.5 3.5 0 0 0 5 5l2-2m-2-8 2-2a3.5 3.5 0 0 1 5 5l-2 2" />
            </svg>
            Kelime Zinciri
          </h1>
          <button
            className="site-button site-button-ghost"
            type="button"
            aria-haspopup="dialog"
            aria-label="Nasıl Oynanır?"
            title="Nasıl Oynanır?"
            onClick={() => setShowHelp(true)}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M9.5 9a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.1 1-1.1 1.8m0 3h.01" />
            </svg>
          </button>
        </div>

        <div className="chain-controls">
          <div className="game-mode-selector" role="group" aria-label="Oyun modu">
            {GAME_MODES.map(item => (
              <button
                key={item.value}
                type="button"
                aria-pressed={mode === item.value}
                disabled={item.value === 'daily' && !dailyAvailable}
                className={mode === item.value ? 'mode-button mode-active' : 'mode-button'}
                onClick={() => switchGame(puzzle.difficulty, item.value)}
              >
                {item.label}
              </button>
            ))}
          </div>

          {isDaily ? (
            <div className="daily-heading">
              Günün Bulmacası
              {dailyDate && <span>#{getDailyNumber(dailyDate)}</span>}
            </div>
          ) : (
            <select
              value={puzzle.difficulty}
              aria-label="Zorluk seviyesi"
              onChange={event => switchGame(event.target.value as Difficulty, mode)}
            >
              {Object.entries(DIFFICULTY_LABELS).filter(([value]) =>
                available.some(item => item.difficulty === value),
              ).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          )}
        </div>
      </header>

      <div className="game-summary">
        {finished ? (
          <GameResult
            key={`${puzzle.id}-${game.startedAt}-${round}`}
            game={game}
            won={won}
            dailyNumber={dailyDate ? getDailyNumber(dailyDate) : null}
            onOpenStatistics={onOpenStatistics}
            onNewGame={isDaily ? undefined : newGame}
          />
        ) : (
          <div className="lives" role="img" aria-label={`${remainingLives} can kaldı`}>
            {Array.from({ length: puzzle.mistake_limit }, (_, index) => (
              <svg
                key={index}
                data-life={index}
                className={index < remainingLives ? 'heart' : 'heart lost'}
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 20.5 4.5 13a4.7 4.7 0 0 1 6.6-6.6l.9.9.9-.9a4.7 4.7 0 0 1 6.6 6.6Z" />
              </svg>
            ))}
          </div>
        )}
      </div>

      {/* GUESS FORM */}

      <form
        className="guess-form"
        onSubmit={event => {
          event.preventDefault()
          submitGuess()
        }}
      >

        <div
          className="board"
          onClick={() => {
            if (!finished && !dialogOpen) {
              inputRef.current?.focus({
                preventScroll: true,
              })
            }
          }}
        >

          {currentSolution.map((word, rowIndex) => {

            const solved = rowIndex < activeRow

            const active =
              rowIndex === activeRow && !finished

            const reveal = solved || lost || won

            let letters: string[]

            if (reveal) {

              letters = [...word]

            } else if (hideLength) {

              letters = active
                ? [...fixedPrefix, ...guess, '…']
                : [clues[rowIndex].firstLetter, '…']

            } else {

              letters = Array.from(
                {
                  length:
                    clues[rowIndex].length ??
                    word.length,
                },
                (_, letterIndex) => {

                  if (active) {
                    return (
                      (fixedPrefix + guess)[letterIndex] ?? ''
                    )
                  }

                  return letterIndex === 0
                    ? clues[rowIndex].firstLetter
                    : ''
                }
              )
            }

            const rowStatus = solved ? 'Çözüldü' : active ? 'Aktif satır' : lost ? 'Açılan cevap' : 'Bekleyen satır'
            const marker = solved ? '✓' : active ? '›' : lost ? '–' : null

            return (
              <div
                key={rowIndex}
                data-row={rowIndex}
                className={active ? 'word-row selected-row' : 'word-row'}
                role="group"
                aria-label={`${rowIndex + 1}. kelime, ${rowStatus}`}
              >
                <span className={lost && !solved ? 'row-marker revealed' : 'row-marker'} aria-hidden="true">
                  {marker}
                </span>
                <div className="word-tiles">
                  {letters.map((letter, letterIndex) => {
                    let tileClass = 'tile'
                    if (solved) {
                      tileClass += ' correct'
                    } else if (lost) {
                      tileClass += ' revealed-answer'
                    } else {
                      if (active) tileClass += ' active'
                      if (letterIndex === 0) {
                        tileClass += ' clue-tile'
                      } else if (active && letterIndex < fixedPrefix.length) {
                        tileClass += ' hint-tile'
                      } else if (active && letterIndex === fixedPrefix.length + guess.length) {
                        tileClass += ' cursor-tile'
                      }
                    }

                    return (
                      <div key={letterIndex} data-letter={letterIndex} className={tileClass}>
                        {uppercase(letter)}
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}

        </div>

        {/* PHYSICAL KEYBOARD */}

        {!finished && (
          <input
            ref={inputRef}
            className="board-input"
            inputMode="none"
            value={guess}
            disabled={dialogOpen}
            onChange={event =>
              updateGuess(event.target.value)
            }
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            aria-label="Kelime tahmini"
          />
        )}

        {/* GAME MESSAGE */}

        <p
          className={finished ? 'result-announcement' : `chain-feedback feedback-${messageType}`}
          role="status"
        >
          {message === 'Oyun kaydedilemedi. Tekrar dene.' ? 'Oyun değiştirilemedi. Tekrar dene.' : message}
        </p>

        {answerReport && (
          <AnswerReportButton report={answerReport} />
        )}

        {!finished && (!isDaily || puzzle.difficulty === 'easy') && (
          <div className="chain-tools">
            {puzzle.difficulty === 'easy' && (
              <button
                type="button"
                className="site-button site-button-secondary hint-button"
                onClick={useHint}
                disabled={hintsRemaining <= 0 || fixedPrefix.length >= currentWord.length}
              >
                İpucu al ({hintsRemaining})
              </button>
            )}
            {!isDaily && (
              <button type="button" className="site-button site-button-ghost new-game-button" onClick={newGame}>
                Yeni Oyun
              </button>
            )}
          </div>
        )}

        {!finished && (
          <>
            {/* VIRTUAL KEYBOARD */}

            <div className="keyboard" role="group" aria-label="Türkçe klavye">

              {KEYBOARD.map(row => (
                <div
                  key={row}
                  className="keyboard-row"
                >
                  {[...row].map(letter => (
                    <button
                      key={letter}
                      type="button"
                      className="key"
                      onClick={() => pressKey(letter)}
                    >
                      {letter}
                    </button>
                  ))}
                </div>
              ))}

            </div>

            {/* ACTIONS */}

            <div className="actions">

              <button
                type="button"
                className="site-button site-button-secondary"
                onClick={backspace}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-7-7 7-7Zm4 4 5 6m0-6-5 6" />
                </svg>
                Sil
              </button>

              <button type="submit" className="site-button site-button-primary">
                Tahmin Et
              </button>

            </div>

          </>
        )}

      </form>

      {/* FEEDBACK */}

      {finished && (
        <FeedbackPanel
          key={`${puzzle.id}-${game.startedAt}-${round}`}
          puzzle={feedbackPuzzle}
        />
      )}

      {isDaily && finished && (
        <div className="daily-completed">
          <strong>Yarın tekrar görüşürüz!</strong>
          <span>
            Yeni günlük bulmaca 00.00'da açılacak.
          </span>
        </div>
      )}

      {showHelp && <ChainHelpDialog onClose={() => setShowHelp(false)} />}

    </main>
  )
}

// ==========================================
// EXPORT
// ==========================================

export default function ChainGame(props: ChainGameProps) {

  if (props.openDaily ? !dailyPuzzles.some(puzzle => puzzle.difficulty === 'medium') : !puzzles.length) {

    return (
      <main className="game-container">
        <h1>Kelime Zinciri</h1>
        <p>Oynanabilir bulmaca bulunamadı.</p>
      </main>
    )
  }

  return <Game available={puzzles.length ? puzzles : dailyPuzzles} {...props} />
}
