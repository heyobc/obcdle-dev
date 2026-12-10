import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { GUESS_LIMITS } from './engine'
import { formatShare, nextIstanbulDay, resultMessage, type Result } from './results'
import '../chain/GameResult.css'

function clock(ms: number) {
  const seconds = Math.floor(Math.max(0, ms) / 1000)
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(unit => String(unit).padStart(2, '0')).join(':')
}

function DailyCountdown() {
  const [deadline] = useState(() => nextIstanbulDay(Date.now()))
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(interval)
  }, [])
  return <p>Sonraki Günlük <strong>{clock(deadline - now)}</strong></p>
}

type Props = {
  result: Result
  targets: string[]
  onStatistics: (button: HTMLButtonElement) => void
  onNewGame?: () => void
}

export default function SekizleResult({ result, targets, onStatistics, onNewGame }: Props) {
  const [shareStatus, setShareStatus] = useState<'ready' | 'sharing' | 'copied' | 'manual'>('ready')
  const heading = useRef<HTMLHeadingElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const share = formatShare(result)
  const wordsSolved = result.solvedAt.filter(index => index !== null).length

  useEffect(() => {
    if (shareStatus === 'manual') field.current?.focus()
  }, [shareStatus])

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    heading.current?.scrollIntoView({ block: 'center' })
  }, [])

  async function shareResult(event: MouseEvent<HTMLButtonElement>) {
    if (shareStatus === 'sharing') return
    event.preventDefault()
    setShareStatus('sharing')
    if (typeof navigator.share === 'function' && (navigator.canShare?.({ text: share }) ?? true)) {
      try {
        await navigator.share({ text: share })
        setShareStatus('ready')
        return
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          setShareStatus('ready')
          return
        }
      }
    }
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(share)
        setShareStatus('copied')
        return
      }
    } catch {
      // The selectable text below still works when clipboard access is denied.
    }
    setShareStatus('manual')
  }

  return (
    <section className={`game-result sekizle-result${result.won ? '' : ' result-lost'}`} aria-labelledby="sekizle-result-title">
      <div className="result-heading">
        <span className="result-icon" aria-hidden="true">{result.won ? '✓' : '×'}</span>
        <div>
          <h2 id="sekizle-result-title" ref={heading} tabIndex={-1}>{result.won ? 'Sekizini de buldun!' : 'Tahmin hakkın bitti.'}</h2>
          <p>{resultMessage(result)}</p>
        </div>
      </div>
      <dl className="result-metrics">
        <div><dt>Çözülen kelime</dt><dd>{wordsSolved}/8</dd></div>
        <div><dt>Tahmin</dt><dd>{result.used}/{GUESS_LIMITS[result.difficulty]}</dd></div>
        <div><dt>Oyun süresi</dt><dd>{result.durationMs === null ? '—' : clock(result.durationMs)}</dd></div>
      </dl>
      <ol className="sekizle-result-words">
        {targets.map((word, index) => (
          <li key={word} data-solved={result.solvedAt[index] !== null}>
            <span className="sekizle-result-board">Kelime {index + 1}</span>
            <strong>{word.toLocaleUpperCase('tr-TR')}</strong>
            <span className="sekizle-result-state">{result.solvedAt[index] === null
              ? 'Çözülemedi' : <><span aria-hidden="true">✓ </span>{result.solvedAt[index]}. tahminde</>}</span>
          </li>
        ))}
      </ol>
      <div className="result-actions">
        {onNewGame && <button type="button" className="site-button site-button-primary" onClick={onNewGame}>Yeni Oyun</button>}
        <button type="button" className="site-button site-button-secondary" aria-disabled={shareStatus === 'sharing'} onClick={shareResult}>Sonucu Paylaş</button>
        <button type="button" className="site-button site-button-secondary" aria-haspopup="dialog" onClick={event => onStatistics(event.currentTarget)}>İstatistikler</button>
      </div>
      {result.mode === 'daily' && <DailyCountdown />}
      <p className="result-copy-status" role="status">{shareStatus === 'copied' && 'Sonuç kopyalandı.'}</p>
      {shareStatus === 'manual' && (
        <div className="result-manual-share">
          <label htmlFor="sekizle-share-text">Paylaşım metnini kopyala</label>
          <textarea id="sekizle-share-text" ref={field} value={share} rows={8} readOnly onFocus={event => event.currentTarget.select()} />
        </div>
      )}
    </section>
  )
}
