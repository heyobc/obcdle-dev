
import {
  useEffect,
  useRef,
  useState,
} from 'react'

import AnswerReportButton from './AnswerReportButton'
import FeedbackPanel from './FeedbackPanel'
import StatisticsPanel from './StatisticsPanel'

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

const rawData = Object.values(dataFiles)[0]

const puzzles: SessionPuzzle[] = rawData
  ? (JSON.parse(rawData) as SessionPuzzle[]).filter(
      puzzle => puzzle.review_status === 'approved'
    )
  : []

// ==========================================
// CONFIGURATION
// ==========================================

const KEYBOARD = [
  'ERTYUIOPĞÜ',
  'ASDFGHJKLŞİ',
  'ZCVBNMÖÇ',
]

const DIFFICULTY_LABELS = {
  easy: 'Kolay',
  medium: 'Orta',
  hard: 'Zor',
}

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

  const targetDifficulty =
    mode === 'daily' ? 'medium' : difficulty

  const saved = loadSavedGame(mode, targetDifficulty)

  if (saved && isCompatibleSave(saved, available)) {

    return {
      game: saved,
      history,
    }
  }

  const session = createGameSession({
    available,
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
  available: SessionPuzzle[]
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

  const mode = activeSlot?.mode ?? loadGameMode()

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

function Game({
  available,
}: {
  available: SessionPuzzle[]
}) {

  const [state, setState] = useState<GameState>(
    () => initializeGame(available)
  )

  const [showStatistics, setShowStatistics] =
    useState(false)

  const [round, setRound] = useState(0)
  const [answerReport, setAnswerReport] =
    useState<AnswerReportInput | null>(null)

  const inputRef = useRef<HTMLInputElement>(null)

  const statisticsButtonRef =
    useRef<HTMLButtonElement>(null)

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
    alternativeAnswers,
    message,
    messageType,
  } = game

  const isDaily = mode === 'daily'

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
        return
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

      setShowStatistics(false)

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

    if (!finished && !showStatistics) {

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
    showStatistics,
  ])

  useEffect(() => {

    function handlePageClick(event: MouseEvent) {

      if (finished || showStatistics) return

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

  }, [finished, showStatistics])

  // ========================================
  // STATISTICS PANEL
  // ========================================

  function openStatistics() {

    if (finished) recordCompletedGame(game)

    setShowStatistics(true)
  }

  function closeStatistics() {

    setShowStatistics(false)

    if (finished) {
      statisticsButtonRef.current?.focus()
    }
  }

  // ========================================
  // MESSAGES
  // ========================================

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
        'Oyun kaydedilemedi. Tekrar dene.',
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

    if (finished || showStatistics) return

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
      showStatistics ||
      hintsRemaining <= 0 ||
      fixedPrefix.length >= currentWord.length
    ) {
      return
    }

    setAnswerReport(null)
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
      message: text,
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
          ? 'Kelime zincirini tamamladın!'
          : alternative
            ? 'Alternatif doğru cevap kabul edildi!'
            : 'Doğru! Sıradaki kelimeye geç.',

        messageType: 'success',
      }
    })
  }

  // ========================================
  // ANSWER ENGINE
  // ========================================

  function submitGuess() {

    if (finished || showStatistics) return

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
          'Geçerli bağlantı, ancak zincir tamamlanamıyor. Can kaybetmedin.',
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
          'Cevap verilen ipuçlarına uymuyor.',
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
          'Alternatif zincir doğrulanamadı. Can kaybetmedin.',
          'warning',
          true
        )

        break

      case 'unknown':

        registerMistake(
          'Bu bağlantı veritabanımızda bulunamadı.'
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
    <main className="game-container">

      <header className="game-header">

        <div className="game-title-row">

          <h1>OBCDLE</h1>

          <button
            ref={statisticsButtonRef}
            className="statistics-trigger"
            type="button"
            aria-label="İstatistikler"
            aria-haspopup="dialog"
            title="İstatistikler"
            onClick={openStatistics}
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 3v18h18" />
              <path d="M8 16v-3" />
              <path d="M13 16V8" />
              <path d="M18 16V5" />
            </svg>
          </button>

        </div>

        <p>Kelime Zinciri</p>

        {/* GAME MODES */}

        <div
          className="game-mode-selector"
          role="group"
          aria-label="Oyun modu"
        >
          {GAME_MODES.map(item => (
            <button
              key={item.value}
              type="button"
              aria-pressed={mode === item.value}
              className={
                mode === item.value
                  ? 'mode-button mode-active'
                  : 'mode-button'
              }
              onClick={() => {
                switchGame(
                  puzzle.difficulty,
                  item.value
                )
              }}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* DAILY TITLE OR DIFFICULTY */}

        {isDaily ? (

          <div className="daily-heading">
            Günün Bulmacası
            {dailyDate && (
              <span>
                #{getDailyNumber(dailyDate)}
              </span>
            )}
          </div>

        ) : (

          <select
            value={puzzle.difficulty}
            aria-label="Zorluk seviyesi"
            onChange={event =>
              switchGame(
                event.target.value as Difficulty,
                mode
              )
            }
          >
            {Object.entries(DIFFICULTY_LABELS).map(
              ([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              )
            )}
          </select>

        )}

      </header>

      {/* LIVES */}

      <div
        className="lives"
        aria-label={`${remainingLives} can kaldı`}
      >
        {Array.from({
          length: puzzle.mistake_limit,
        }).map((_, index) => (
          <span
            key={index}
            className={
              index < remainingLives
                ? 'heart'
                : 'heart lost'
            }
          >
            {index < remainingLives ? '❤️' : '🖤'}
          </span>
        ))}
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
            if (!finished && !showStatistics) {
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

            return (
              <div
                key={rowIndex}
                className={
                  active
                    ? 'word-row selected-row'
                    : 'word-row'
                }
              >

                {letters.map((letter, letterIndex) => {

                  let tileClass = 'tile'

                  if (solved) {

                    tileClass += ' correct'

                  } else if (lost) {

                    tileClass += ' revealed-answer'

                  } else if (active) {

                    tileClass += ' active'

                    if (letterIndex === 0) {

                      tileClass += ' clue-tile'

                    } else if (
                      letterIndex < fixedPrefix.length
                    ) {

                      tileClass += ' hint-tile'

                    } else if (
                      letterIndex ===
                      fixedPrefix.length + guess.length
                    ) {

                      tileClass += ' cursor-tile'
                    }

                  } else if (letterIndex === 0) {

                    tileClass += ' clue-tile'
                  }

                  return (
                    <div
                      key={letterIndex}
                      className={tileClass}
                    >
                      {uppercase(letter)}
                    </div>
                  )
                })}

              </div>
            )
          })}

        </div>

        {/* PHYSICAL KEYBOARD */}

        {!finished && (
          <input
            ref={inputRef}
            className="board-input"
            value={guess}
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
          className={`feedback feedback-${messageType}`}
          role="status"
        >
          {message}
        </p>

        {answerReport && (
          <AnswerReportButton report={answerReport} />
        )}

        {!finished && (
          <>

            {/* HINTS */}

            {puzzle.difficulty === 'easy' && (
              <div className="hint-area">
                <button
                  type="button"
                  onClick={useHint}
                  disabled={
                    hintsRemaining <= 0 ||
                    fixedPrefix.length >= currentWord.length
                  }
                >
                  İpucu al ({hintsRemaining})
                </button>
              </div>
            )}

            {/* VIRTUAL KEYBOARD */}

            <div className="keyboard">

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
                onClick={backspace}
              >
                Sil
              </button>

              <button type="submit">
                Tahmin Et
              </button>

            </div>

          </>
        )}

      </form>

      {/* GAME RESULT */}

      {finished && (
        <div className="game-result">

          <h2>
            {won ? 'Tebrikler!' : 'Oyun Bitti'}
          </h2>

          <p>
            {won
              ? 'Kelime zincirini tamamladın.'
              : 'Hata hakkın kalmadı.'}
          </p>

          <p>
            {currentSolution.map(uppercase).join(' → ')}
          </p>

          {hintsUsed > 0 && (
            <p>
              Kullanılan ipucu: {hintsUsed}
            </p>
          )}

          {alternativeAnswers > 0 && (
            <p>
              Alternatif doğru cevap: {alternativeAnswers}
            </p>
          )}

        </div>
      )}

      {/* FEEDBACK */}

      {finished && (
        <FeedbackPanel
          key={`${puzzle.id}-${game.startedAt}-${round}`}
          puzzle={feedbackPuzzle}
        />
      )}

      {/* NEW GAME OR DAILY COMPLETION */}

      {!isDaily && (
        <button
          className="new-game-button"
          type="button"
          onClick={newGame}
        >
          Yeni Oyun
        </button>
      )}

      {isDaily && finished && (
        <div className="daily-completed">
          <strong>Yarın tekrar görüşürüz!</strong>
          <span>
            Yeni günlük bulmaca 00.00'da açılacak.
          </span>
        </div>
      )}

      {/* STATISTICS */}

      {showStatistics && (
        <StatisticsPanel onClose={closeStatistics} />
      )}

      <footer className="game-footer">
        <p>OBCDLE · Kelime Zinciri · v0.8.5 Alpha</p>
      </footer>

    </main>
  )
}

// ==========================================
// EXPORT
// ==========================================

export default function ChainGame() {

  if (!puzzles.length) {

    return (
      <main className="game-container">
        <h1>OBCDLE</h1>
        <p>Oynanabilir bulmaca bulunamadı.</p>
      </main>
    )
  }

  return <Game available={puzzles} />
}
