import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { BOARD_COUNT, getBoards, getKeyStates, getOutcome, GUESS_LIMITS, normalizeWord, submitGuess, WORD_LENGTH, type Difficulty, type LetterState } from './engine'
import { dailyAvailable, istanbulDate, rememberTargets, slotDifficulty, type Mode, type RecentGames, type Slot } from './modes'
import { loadDifficulty, loadMode, loadRecent, loadRound, restartRound, roundVocabulary, savePreferences, saveRound, slotKey, type Round } from './storage'
import { getResult } from './results'
import { recordResult } from './statistics'
import SekizleResult from './SekizleResult'
import { DictionarySources, WordReportButton } from './DictionaryPanels'
import './OctordleGame.css'

const keyboard = ['ERTYUIOPĞÜ', 'ASDFGHJKLŞİ', 'ZCVBNMÖÇ']
const letters = new Set(normalizeWord(keyboard.join('')))
const interactive = 'button, select, input, textarea, a, label, dialog, [contenteditable]:not([contenteditable="false"])'
const stateLabels = { correct: 'Doğru konum', present: 'Yanlış konum', absent: 'Bu konum için eşleşme yok' }
const marks = { correct: '✓', present: '↔', absent: '·' }
const modes = { classic: 'Klasik', unlimited: 'Sınırsız', daily: 'Günlük' } as const
const difficulties = { easy: 'Kolay', medium: 'Orta', hard: 'Zor' } as const
const errors = { length: 'Beş harf yaz.', unknown: 'Bu kelime sözlüğümüzde bulunamadı.', duplicate: 'Bu kelimeyi zaten denedin.' }

function Tiles({ word, states }: { word: string; states?: LetterState[] }) {
  return (
    <div className="octordle-tiles">
      {Array.from({ length: WORD_LENGTH }, (_, index) => {
        const letter = word[index]?.toLocaleUpperCase('tr-TR')
        const state = states?.[index]
        return (
          <span key={index} className="octordle-tile" data-state={state}>
            <span aria-hidden="true">{letter}</span>
            {state && <span className="octordle-mark" aria-hidden="true">{marks[state]}</span>}
            {letter && <span className="octordle-sr">{letter}{state ? `, ${stateLabels[state]}` : ''}</span>}
          </span>
        )
      })}
    </div>
  )
}

type Session = {
  slot: Slot
  preferredDifficulty: Difficulty
  rounds: Record<string, Round>
  recent: RecentGames
}

function openSlot(previous: Session | undefined, mode: Mode, difficulty: Difficulty, date = istanbulDate()): Session {
  if (mode === 'daily' && !dailyAvailable(date)) mode = 'classic'
  const slot: Slot = mode === 'daily' ? { mode, date } : { mode, difficulty }
  const key = slotKey(slot)
  const recent = previous?.recent ?? loadRecent()
  const cached = previous?.rounds[key]
  const round = cached ?? loadRound(slot, recent)
  return {
    slot,
    preferredDifficulty: difficulty,
    rounds: { ...previous?.rounds, [key]: round },
    recent: cached ? recent : rememberTargets(recent, slot, round.game.targets),
  }
}

export default function OctordleGame({ modalOpen, onOpenStatistics }: {
  modalOpen: boolean
  onOpenStatistics: (button: HTMLButtonElement) => void
}) {
  const [session, setSession] = useState(() => openSlot(undefined, loadMode(), loadDifficulty()))
  const [active, setActive] = useState(0)
  const [message, setMessage] = useState('')
  const area = useRef<HTMLElement>(null)
  const dock = useRef<HTMLElement>(null)
  const help = useRef<HTMLDialogElement>(null)
  const sections = useRef<(HTMLElement | null)[]>([])
  const { slot, preferredDifficulty, recent } = session
  const roundKey = slotKey(slot)
  const mode = slot.mode
  const difficulty = slotDifficulty(slot)
  const round = session.rounds[roundKey]
  const { game, draft } = round
  const limit = GUESS_LIMITS[difficulty]
  const outcome = getOutcome(game, difficulty)
  const boards = getBoards(game)
  const keyStates = getKeyStates(boards[active].rows)
  const solved = boards.filter(board => board.solved).length
  const result = getResult(slot, round)
  const playing = outcome === 'playing'

  useEffect(() => {
    saveRound(slot, round)
    const completed = getResult(slot, round)
    if (completed) recordResult(completed)
  }, [slot, round])
  useEffect(() => { savePreferences(mode, preferredDifficulty, recent) }, [mode, preferredDifficulty, recent])
  useEffect(() => {
    if (slot.mode !== 'daily') return
    function refreshDate() {
      const date = istanbulDate()
      if (slot.mode !== 'daily' || slot.date === date) return
      setSession(current => current.slot.mode === 'daily' && current.slot.date !== date
        ? openSlot(current, 'daily', current.preferredDifficulty, date)
        : current)
      setMessage('')
    }
    refreshDate()
    const interval = window.setInterval(refreshDate, 1000)
    window.addEventListener('focus', refreshDate)
    document.addEventListener('visibilitychange', refreshDate)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', refreshDate)
      document.removeEventListener('visibilitychange', refreshDate)
    }
  }, [slot])
  useEffect(() => { area.current?.focus({ preventScroll: true }) }, [])
  useEffect(() => {
    const controls = dock.current
    const page = area.current
    if (!controls || !page) return
    const measure = () => page.style.setProperty('--octordle-dock-height', `${controls.offsetHeight}px`)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(controls)
    return () => observer.disconnect()
  }, [])

  function chooseBoard(index: number) {
    setActive(index)
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    sections.current[index]?.scrollIntoView({ block: 'start', behavior: reduced ? 'instant' : 'smooth' })
  }

  function switchSlot(nextMode: Mode, nextDifficulty: Difficulty) {
    setSession(current => openSlot(current, nextMode, nextDifficulty))
    setMessage('')
  }

  function updateRound(update: (previous: Round) => Round) {
    setSession(current => ({
      ...current, rounds: { ...current.rounds, [roundKey]: update(current.rounds[roundKey]) },
    }))
  }

  function press(key: string) {
    if (slot.mode === 'daily' && slot.date !== istanbulDate()) {
      switchSlot('daily', preferredDifficulty)
      return
    }
    if (!playing || modalOpen) return
    if (key === 'Enter') {
      const result = submitGuess(game, draft, roundVocabulary(round), difficulty)
      if (result.status === 'accepted') {
        const finishedAt = getOutcome(result.game, difficulty) === 'playing' ? undefined : Date.now()
        updateRound(previous => ({ ...previous, game: result.game, draft: '', finishedAt }))
        setMessage('')
      } else if (result.status !== 'finished') {
        setMessage(errors[result.status])
      }
    } else {
      setMessage('')
      updateRound(previous => {
        const next = key === 'Backspace' ? previous.draft.slice(0, -1) : (previous.draft + normalizeWord(key)).slice(0, WORD_LENGTH)
        return { ...previous, draft: next }
      })
    }
  }

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (!playing || modalOpen || document.querySelector('dialog[open]') ||
          event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey ||
          (event.target instanceof Element && event.target.closest(interactive))) return
      const key = event.key
      if (key !== 'Enter' && key !== 'Backspace' && !letters.has(normalizeWord(key))) return
      event.preventDefault()
      if (key !== 'Enter' || !event.repeat) press(key)
    }

    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  })

  function focusBoard(event: MouseEvent<HTMLElement>) {
    if (playing && !modalOpen && event.target instanceof Element && !event.target.closest(interactive)) {
      area.current?.focus({ preventScroll: true })
    }
  }

  function startNewGame() {
    setSession(current => {
      const next = restartRound(current.slot, current.recent)
      if (!next) return current
      return {
        ...current,
        rounds: { ...current.rounds, [slotKey(current.slot)]: next },
        recent: rememberTargets(current.recent, current.slot, next.game.targets),
      }
    })
    setActive(0)
    setMessage('')
    area.current?.focus({ preventScroll: true })
  }

  return (
    <main className="octordle" ref={area} tabIndex={-1} onClick={focusBoard}>
      <header className="octordle-header">
        <div>
          <h1>Sekizle</h1>
          <p>Aynı tahminle sekiz farklı kelimeyi çöz.</p>
        </div>
        <button type="button" className="site-button site-button-ghost" aria-haspopup="dialog"
          onClick={() => help.current?.showModal()}>Nasıl oynanır?</button>
        <DictionarySources roundVersion={round.dictionaryVersion} />
        {mode !== 'daily' && playing && (
          <button className="site-button site-button-secondary" type="button" onClick={startNewGame}>Yeni oyun</button>
        )}
      </header>
      <div className="octordle-mode">
        <div className="game-mode-selector" role="group" aria-label="Oyun modu">
          {Object.entries(modes).map(([value, label]) => (
            <button key={value} type="button" aria-pressed={mode === value}
              disabled={value === 'daily' && !dailyAvailable()}
              className={mode === value ? 'mode-button mode-active' : 'mode-button'}
              onClick={event => {
                switchSlot(value as Mode, preferredDifficulty)
                if (event.detail > 0) area.current?.focus({ preventScroll: true })
              }}>{label}</button>
          ))}
        </div>
        {!dailyAvailable() && <p className="octordle-daily">Günlük oyun henüz açılmadı.</p>}
      </div>
      {slot.mode === 'daily' ? (
        <p className="octordle-daily">Günün bulmacası <time dateTime={slot.date}>{slot.date.split('-').reverse().join('.')}</time> · 13 tahmin hakkı</p>
      ) : (
        <div className="octordle-difficulties" role="group" aria-label="Zorluk">
          {Object.entries(difficulties).map(([value, label]) => (
            <button key={value} type="button" className="site-button site-button-ghost"
              aria-pressed={difficulty === value} onClick={event => {
                switchSlot(mode, value as Difficulty)
                if (event.detail > 0) area.current?.focus({ preventScroll: true })
              }}>{label}</button>
          ))}
        </div>
      )}
      <dialog className="octordle-help" ref={help} aria-labelledby="octordle-help-title"
        onClick={event => { if (event.target === event.currentTarget) help.current?.close() }}>
        <div>
          <h2 id="octordle-help-title">Sekizle nasıl oynanır?</h2>
          <p>Her beş harfli tahmin, çözülmemiş sekiz kelimeye ortak uygulanır. Bir kelimeyi bulduğunda tahtası sabit kalır.</p>
          <p>Yeşil ✓ doğru konumu, sarı ↔ yanlış konumu, gri · eşleşme olmadığını gösterir. Klavye seçili kelimenin harflerini renklendirir.</p>
          <p>Klasik ve Sınırsız modda Kolay 15, Orta 13, Zor 11 tahmin hakkı verir. Günlük bulmaca 13 tahminliktir ve İstanbul saatiyle gece yarısı yenilenir.</p>
          <button type="button" className="site-button site-button-secondary" onClick={() => help.current?.close()}>Kapat</button>
        </div>
      </dialog>
      <p className="octordle-progress" role="status">
        <span>Çözülen <strong>{solved}/{BOARD_COUNT}</strong></span>
        <span>Kalan tahmin <strong>{limit - game.guesses.length}</strong></span>
      </p>
      {result && (
        <SekizleResult key={result.id} result={result} targets={game.targets}
          onStatistics={onOpenStatistics} onNewGame={mode === 'daily' ? undefined : startNewGame} />
      )}
      <div className="octordle-boards">
        {boards.map((board, index) => (
          <section className="octordle-board" data-active={active === index ? 'true' : undefined}
            key={index} ref={element => { sections.current[index] = element }} onClick={() => setActive(index)}
            aria-labelledby={`octordle-board-${index}`}>
            <h2 id={`octordle-board-${index}`}>
              <span>Kelime {index + 1} — {board.rows.length}/{limit}</span>
              {board.solved && <small>✓ {board.solvedAt + 1}. tahminde çözüldü</small>}
            </h2>
            {Array.from({ length: limit }, (_, row) => {
              const attempt = board.rows[row]
              const isDraft = playing && !board.solved && row === game.guesses.length
              return <Tiles key={row} word={attempt?.word ?? (isDraft ? draft : '')} states={attempt?.states} />
            })}
            {outcome === 'lost' && !board.solved && (
              <p className="octordle-answer">Cevap <strong>{game.targets[index].toLocaleUpperCase('tr-TR')}</strong></p>
            )}
          </section>
        ))}
      </div>
      <section className="octordle-controls" ref={dock} aria-label="Tahmin ve kelime navigasyonu">
        {playing && (
          <div className="octordle-feedback-row">
            <p className="octordle-feedback" role="status">
              {message || (draft ? `Tahminin: ${draft.toLocaleUpperCase('tr-TR')}` : 'Beş harfli bir tahmin yaz.')}
            </p>
            {message === errors.unknown && <WordReportButton key={`${roundKey}:${draft}`} word={draft}
              version={round.dictionaryVersion} />}
          </div>
        )}
        <nav className="octordle-jump" aria-label="Kelimeye git">
          {boards.map((board, index) => (
            <button type="button" key={index} aria-label={`Kelime ${index + 1}${board.solved ? ', çözüldü' : ''}`}
              aria-pressed={active === index} onMouseDown={event => event.preventDefault()}
              onClick={event => {
                chooseBoard(index)
                if (event.detail > 0) area.current?.focus({ preventScroll: true })
              }}>{index + 1}{board.solved && <span aria-hidden="true">✓</span>}</button>
          ))}
        </nav>
        {playing && <>
          <div className="octordle-keyboard" role="group" aria-label="Türkçe sanal klavye">
            {keyboard.map(row => (
              <div className="octordle-key-row" key={row}>
                {[...row].map(letter => {
                  const state = keyStates.get(normalizeWord(letter))
                  return (
                    <button type="button" key={letter} data-state={state}
                      aria-label={state ? `${letter}, ${stateLabels[state]}` : letter}
                      onMouseDown={event => event.preventDefault()} onClick={() => press(letter)}>
                      {letter}{state && <span className="octordle-mark" aria-hidden="true">{marks[state]}</span>}
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
          <div className="octordle-actions">
            <button className="site-button site-button-secondary" type="button" onMouseDown={event => event.preventDefault()} onClick={() => press('Backspace')}>Sil</button>
            <button className="site-button site-button-primary" type="button" onMouseDown={event => event.preventDefault()} onClick={() => press('Enter')}>Tahmin et</button>
          </div>
        </>}
      </section>
    </main>
  )
}
