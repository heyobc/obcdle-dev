import { useEffect, useRef, useState } from 'react'
import type { SavedGame } from './gameStorage'
import { formatResultShare, getResultMetrics } from './gameResults'
import { getResultMessage } from './resultMessages'
import './GameResult.css'

interface GameResultProps {
  game: SavedGame
  won: boolean
  dailyNumber: number | null
  onOpenStatistics: (opener: HTMLButtonElement) => void
  onNewGame?: () => void
}

type ShareStatus = 'ready' | 'sharing' | 'copied' | 'manual'

export default function GameResult({ game, won, dailyNumber, onOpenStatistics, onNewGame }: GameResultProps) {
  const [shareStatus, setShareStatus] = useState<ShareStatus>('ready')
  const manualText = useRef<HTMLTextAreaElement>(null)
  const metrics = getResultMetrics(game)
  const shareText = formatResultShare({ ...metrics, mode: game.mode, difficulty: game.puzzle.difficulty, dailyNumber })
  const gameId = game.mode === 'daily'
    ? game.puzzle.id
    : JSON.stringify([game.mode, game.puzzle.difficulty, game.puzzle.id, game.startedAt])
  const message = getResultMessage(gameId, won)

  useEffect(() => {
    if (shareStatus === 'manual') manualText.current?.focus()
  }, [shareStatus])

  function showManualShare() {
    setShareStatus('manual')
    manualText.current?.focus()
  }

  async function shareResult() {
    if (shareStatus === 'sharing') return
    setShareStatus('sharing')

    const data = { text: shareText }
    let usedNativeShare = false

    try {
      if (typeof navigator.share === 'function' && (navigator.canShare?.(data) ?? true)) {
        usedNativeShare = true
        await navigator.share(data)
        setShareStatus('ready')
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText)
        setShareStatus('copied')
      } else {
        showManualShare()
      }
    } catch (error) {
      if (usedNativeShare && error instanceof DOMException && error.name === 'AbortError') {
        setShareStatus('ready')
      } else {
        showManualShare()
      }
    }
  }

  const values = [
    { label: 'Kalan can', value: `${metrics.remainingLives}/${metrics.mistakeLimit}` },
    { label: 'Çözülen kelime', value: `${metrics.solvedWords}/${metrics.totalWords}` },
    { label: 'Toplam hata', value: game.mistakes },
  ]
  if (game.hintsUsed > 0) values.push({ label: 'Kullanılan ipucu', value: game.hintsUsed })
  if (game.alternativeAnswers > 0) values.push({ label: 'Alternatif doğru cevap', value: game.alternativeAnswers })

  return (
    <section className={won ? 'game-result' : 'game-result result-lost'} aria-labelledby="game-result-title">
      <div className="result-heading">
        <span className="result-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {won
              ? <path d="M8 4h8v5a4 4 0 0 1-8 0V4Zm0 2H4v1a4 4 0 0 0 4 4m8-5h4v1a4 4 0 0 1-4 4m-4 2v5m-4 2h8m-7 0v-2h6v2" />
              : <path d="M12 20.5 4.5 13a4.7 4.7 0 0 1 6.6-6.6l.9.9.9-.9a4.7 4.7 0 0 1 6.6 6.6ZM12 7.3l-2 4.2 3 1.8-2 3.4" />}
          </svg>
        </span>
        <div>
          <h2 id="game-result-title" tabIndex={-1}>{won ? 'Zinciri tamamladın!' : 'Bu sefer olmadı.'}</h2>
          <p>{message}</p>
        </div>
      </div>

      <dl className="result-metrics">
        {values.map(({ label, value }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      <div className="result-actions">
        <button
          type="button"
          className="site-button site-button-primary result-share"
          aria-disabled={shareStatus === 'sharing'}
          onClick={shareResult}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 15V3m-4 4 4-4 4 4m-9 4H5v9h14v-9h-2" />
          </svg>
          Paylaş
        </button>
        <button
          type="button"
          className="site-button site-button-secondary result-statistics"
          aria-haspopup="dialog"
          onClick={event => onOpenStatistics(event.currentTarget)}
        >
          İstatistikler
        </button>
        {onNewGame && (
          <button type="button" className="site-button site-button-ghost new-game-button" onClick={onNewGame}>
            Yeni Oyun
          </button>
        )}
      </div>

      <p className="result-copy-status" role="status">
        {shareStatus === 'copied' && 'Sonuç kopyalandı.'}
      </p>
      {shareStatus === 'manual' && (
        <div className="result-manual-share">
          <label htmlFor="result-share-text">Paylaşım metnini kopyala</label>
          <textarea
            id="result-share-text"
            ref={manualText}
            value={shareText}
            readOnly
            rows={5}
            onFocus={event => event.currentTarget.select()}
          />
        </div>
      )}
    </section>
  )
}
