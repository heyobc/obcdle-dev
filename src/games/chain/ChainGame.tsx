
import { useEffect, useRef, useState } from 'react'
import FeedbackPanel from './FeedbackPanel'

import {
  loadHistory,
  saveHistory,
  selectNextPuzzle,
} from './history'

type Difficulty = 'easy' | 'medium' | 'hard'

interface Puzzle {
  id: string
  difficulty: Difficulty
  solution: string[]
  mistake_limit: number
  review_status: string
}

// ==========================================
// PUZZLE DATABASE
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

const puzzles: Puzzle[] = rawData
  ? (JSON.parse(rawData) as Puzzle[]).filter(
      puzzle => puzzle.review_status === 'approved'
    )
  : []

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

function normalizeWord(word: string): string {
  return word
    .normalize('NFC')
    .toLocaleLowerCase('tr-TR')
    .replace(/[^abcçdefgğhıijklmnoöprsştuüvyz]/g, '')
}

function uppercase(word: string): string {
  return word.toLocaleUpperCase('tr-TR')
}

// ==========================================
// GAME COMPONENT
// ==========================================

function Game({ available }: { available: Puzzle[] }) {

  const [session, setSession] = useState(() => {
    const history = loadHistory()

    const difficulty = available.some(
      puzzle => puzzle.difficulty === 'easy'
    )
      ? 'easy'
      : available[0].difficulty

    return selectNextPuzzle(
      available,
      difficulty,
      history
    )
  })

  const puzzle = session.puzzle

  const [activeRow, setActiveRow] = useState(1)
  const [mistakes, setMistakes] = useState(0)
  const [guess, setGuess] = useState('')
  const [round, setRound] = useState(0)

  const [hintsUsed, setHintsUsed] = useState(0)
  const [hintLetters, setHintLetters] = useState(0)

  const [message, setMessage] = useState(
    'Verilen ilk harften devam et.'
  )

  const inputRef = useRef<HTMLInputElement>(null)

  const totalWords = puzzle.solution.length

  const won = activeRow >= totalWords
  const lost = mistakes >= puzzle.mistake_limit
  const finished = won || lost

  const hideLength = puzzle.difficulty === 'hard'

  const hintLimit = HINT_LIMITS[puzzle.difficulty]

  const remainingHints = Math.max(
    0,
    hintLimit - hintsUsed
  )

  const remaining = Math.max(
    0,
    puzzle.mistake_limit - mistakes
  )

  const currentWord = finished
    ? ''
    : puzzle.solution[activeRow]

  const fixedPrefix = currentWord.slice(
    0,
    1 + hintLetters
  )

  const availableDifficulties = (
    ['easy', 'medium', 'hard'] as Difficulty[]
  ).filter(difficulty =>
    available.some(
      item => item.difficulty === difficulty
    )
  )

  // ========================================
  // PERSISTENT GAME HISTORY
  // ========================================

  useEffect(() => {
    const saved = saveHistory(session.history)

    if (!saved) {
      console.warn(
        'OBCDLE: Game history could not be saved.'
      )
    }
  }, [session.history])

  // ========================================
  // KEYBOARD FOCUS
  // ========================================

  useEffect(() => {
    if (!finished) {
      inputRef.current?.focus({
        preventScroll: true,
      })
    }
  }, [activeRow, puzzle.id, finished, round])

  useEffect(() => {
    if (finished) return

    function handlePageClick(event: MouseEvent) {
      const target = event.target

      if (!(target instanceof Element)) return

      if (
        target.closest(
          'button, select, option, input, textarea, a, label, [contenteditable="true"]'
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
  }, [finished])

  function focusInput() {
    inputRef.current?.focus({
      preventScroll: true,
    })
  }

  // ========================================
  // NEW GAME AND ANTI-REPETITION
  // ========================================

  function newGame(
    difficulty: Difficulty = puzzle.difficulty
  ) {

    if (
      !available.some(
        item => item.difficulty === difficulty
      )
    ) {
      return
    }

    const next = selectNextPuzzle(
      available,
      difficulty,
      session.history
    )

    setSession(next)

    setActiveRow(1)
    setMistakes(0)
    setGuess('')
    setHintsUsed(0)
    setHintLetters(0)
    setRound(previous => previous + 1)

    setMessage(
      'Verilen ilk harften devam et.'
    )
  }

  // ========================================
  // INPUT MANAGEMENT
  // ========================================

  function updateGuess(value: string) {
    if (finished) return

    const normalized = normalizeWord(value)

    setGuess(
      hideLength
        ? normalized.slice(0, 30)
        : normalized.slice(
            0,
            Math.max(
              0,
              currentWord.length -
                fixedPrefix.length
            )
          )
    )
  }

  function pressKey(letter: string) {
    if (finished) return

    updateGuess(guess + letter)
    focusInput()
  }

  function backspace() {
    if (finished) return

    setGuess(previous =>
      previous.slice(0, -1)
    )

    focusInput()
  }

  // ========================================
  // HINT SYSTEM
  // ========================================

  function useHint() {

    if (
      finished ||
      remainingHints <= 0 ||
      fixedPrefix.length >= currentWord.length
    ) {
      return
    }

    setHintsUsed(previous => previous + 1)
    setHintLetters(previous => previous + 1)
    setGuess('')

    setMessage(
      'Bir harf açıldı. Kalan harfleri tamamla.'
    )

    focusInput()
  }

  // ========================================
  // GUESS VALIDATION
  // ========================================

  function submitGuess() {

    if (finished) return

    const answer = fixedPrefix + guess

    if (
      !hideLength &&
      answer.length !== currentWord.length
    ) {
      setMessage(
        'Kelimenin bütün harflerini doldur.'
      )

      focusInput()
      return
    }

    if (!guess && answer !== currentWord) {
      setMessage('Önce bir kelime gir.')
      focusInput()
      return
    }

    if (answer === currentWord) {

      const nextRow = activeRow + 1

      setActiveRow(nextRow)
      setGuess('')
      setHintLetters(0)

      setMessage(
        nextRow >= totalWords
          ? 'Tebrikler! Zinciri tamamladın.'
          : 'Doğru! Sıradaki kelimeyi bul.'
      )

    } else {

      const nextMistakes = mistakes + 1

      setMistakes(nextMistakes)
      setGuess('')

      setMessage(
        nextMistakes >= puzzle.mistake_limit
          ? 'Oyun bitti. Çözüm gösteriliyor.'
          : 'Yanlış tahmin. Tekrar dene.'
      )

      focusInput()
    }
  }

  // ========================================
  // GAME INTERFACE
  // ========================================

  return (

    <main className="game-container">

      <header className="game-header">

        <h1>Kelime Zinciri</h1>

        <p>
          Birbirine bağlı kelimeleri keşfet.
        </p>

        <select
          className="difficulty-select"
          aria-label="Zorluk seviyesi"
          value={puzzle.difficulty}
          onChange={event =>
            newGame(
              event.target.value as Difficulty
            )
          }
        >
          {availableDifficulties.map(difficulty => (
            <option
              key={difficulty}
              value={difficulty}
            >
              {DIFFICULTY_LABELS[difficulty]}
            </option>
          ))}
        </select>

      </header>

      {/* REMAINING LIVES */}

      <div
        className="lives"
        aria-label={`${remaining} hata hakkı kaldı`}
      >
        {Array.from(
          { length: puzzle.mistake_limit },
          (_, index) => (
            <span
              key={index}
              className={
                index < remaining
                  ? 'heart'
                  : 'heart empty'
              }
            >
              ♥
            </span>
          )
        )}
      </div>

      {/* GAME FORM */}

      <form
        className="guess-form"
        onSubmit={event => {
          event.preventDefault()
          submitGuess()
        }}
      >

        <div className="board">

          {puzzle.solution.map((word, row) => {

            const revealed =
              row === 0 ||
              row < activeRow ||
              lost

            const active =
              row === activeRow &&
              !finished

            let letters: string[]

            if (revealed) {

              letters = Array.from(word)

            } else if (hideLength) {

              letters = active
                ? [
                    word[0],
                    ...Array.from(guess),
                    '…',
                  ]
                : [word[0], '…']

            } else {

              letters = Array.from(
                { length: word.length },
                (_, column) => {

                  if (column === 0) {
                    return word[0]
                  }

                  if (
                    active &&
                    column < fixedPrefix.length
                  ) {
                    return fixedPrefix[column]
                  }

                  return active
                    ? guess[
                        column - fixedPrefix.length
                      ] ?? ''
                    : ''
                }
              )
            }

            return (

              <div
                className={
                  `word-row ${
                    active ? 'selected-row' : ''
                  }`
                }
                key={row}
                onClick={
                  active ? focusInput : undefined
                }
              >

                {letters.map((letter, column) => {

                  const tileClass = revealed
                    ? lost && row >= activeRow
                      ? 'tile revealed-answer'
                      : 'tile correct'
                    : active
                      ? 'tile active'
                      : 'tile'

                  const isClue =
                    !revealed && column === 0

                  const isHint =
                    active &&
                    column > 0 &&
                    column < fixedPrefix.length

                  const isCursor =
                    active &&
                    column ===
                      fixedPrefix.length + guess.length

                  return (
                    <div
                      key={column}
                      className={[
                        tileClass,
                        isClue ? 'clue-tile' : '',
                        isHint ? 'hint-tile' : '',
                        isCursor ? 'cursor-tile' : '',
                      ].join(' ')}
                    >
                      {uppercase(letter)}
                    </div>
                  )
                })}

                {active && (
                  <input
                    ref={inputRef}
                    className="board-input"
                    value={guess}
                    aria-label="Kelimenin kalan harfleri"
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    onChange={event =>
                      updateGuess(event.target.value)
                    }
                  />
                )}

              </div>
            )
          })}

        </div>

        <p className="feedback" aria-live="polite">
          {message}
        </p>

        {!finished && (

          <>

            {/* HINT BUTTON */}

            {puzzle.difficulty === 'easy' && (

              <div className="hint-area">

                <button
                  type="button"
                  className="hint-button"
                  onMouseDown={event =>
                    event.preventDefault()
                  }
                  onClick={useHint}
                  disabled={
                    remainingHints <= 0 ||
                    fixedPrefix.length >=
                      currentWord.length
                  }
                >
                  İpucu ({remainingHints}/{hintLimit})
                </button>

                <span className="hint-description">
                  Bir doğru harf açar.
                </span>

              </div>
            )}

            {/* VIRTUAL KEYBOARD */}

            <div className="keyboard">

              {KEYBOARD.map((letters, index) => (

                <div
                  className="keyboard-row"
                  key={index}
                >

                  {Array.from(letters).map(letter => (

                    <button
                      type="button"
                      key={letter}
                      className="key"
                      onMouseDown={event =>
                        event.preventDefault()
                      }
                      onClick={() => pressKey(letter)}
                    >
                      {letter}
                    </button>

                  ))}

                </div>

              ))}

            </div>

            {/* ACTION BUTTONS */}

            <div className="actions">

              <button
                type="button"
                className="secondary-button"
                onMouseDown={event =>
                  event.preventDefault()
                }
                onClick={backspace}
              >
                Sil
              </button>

              <button
                type="submit"
                className="primary-button"
                onMouseDown={event =>
                  event.preventDefault()
                }
              >
                Tahmin Et
              </button>

            </div>

          </>

        )}

      </form>

      {/* GAME RESULT */}

      {finished && (

        <div className="result">

          <h2>
            {won ? 'Kazandın!' : 'Oyun Bitti'}
          </h2>

          <p>
            {activeRow - 1} / {totalWords - 1}
            {' kelime çözüldü.'}
          </p>

          <p>Hata sayısı: {mistakes}</p>

          {puzzle.difficulty === 'easy' && (
            <p>Kullanılan ipucu: {hintsUsed}</p>
          )}

        </div>

      )}

      {/* FEEDBACK PANEL */}

      {finished && (
        <FeedbackPanel
          key={`${puzzle.id}-${round}`}
          puzzle={puzzle}
        />
      )}

      {/* NEW GAME BUTTON */}

      <button
        type="button"
        className="new-game-button"
        onClick={() => newGame()}
      >
        Yeni Oyun
      </button>

      <p className="game-footer">
        OBCDLE · Kelime Zinciri · v0.6.2 Alpha
      </p>

    </main>

  )
}

export default function ChainGame() {

  if (puzzles.length === 0) {
    return (
      <main className="game-container">
        <h2>Bulmaca bulunamadı.</h2>

        <p>
          Önce Python veri hazırlama
          scriptlerini çalıştır.
        </p>
      </main>
    )
  }

  return <Game available={puzzles} />
}
