import { useEffect, useRef, useState } from 'react'
import type { Difficulty } from './engine'
import type { Mode } from './modes'
import { difficultyNames, modeNames } from './results'
import { loadResults, summarizeResults } from './statistics'
import '../chain/StatisticsPanel.css'

const modes = { all: 'Tümü', ...modeNames }
const levels = { all: 'Tümü', ...difficultyNames }
const decimal = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 })
const format = (value: number | null) => value === null ? '—' : decimal.format(value)

export default function SekizleStatistics({ onClose }: { onClose: () => void }) {
  const [records] = useState(loadResults)
  const [mode, setMode] = useState<Mode | 'all'>('all')
  const [difficulty, setDifficulty] = useState<Difficulty | 'all'>('all')
  const stats = summarizeResults(records, mode, difficulty)
  const dialog = useRef<HTMLDialogElement>(null)
  const maximum = Math.max(1, ...stats.distribution)

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  const values = [
    ['Oynanan', stats.played], ['Kazanılan', stats.wins], ['Kaybedilen', stats.losses],
    ['Kazanma oranı', `% ${format(stats.winRate)}`], ['Güncel kazanma serisi', stats.current],
    ['En uzun kazanma serisi', stats.longest], ['Ortalama çözülen kelime', format(stats.averageSolved)],
    ['Kazanılan oyunlarda ortalama tahmin', format(stats.averageWinGuesses)],
  ]

  return (
    <dialog ref={dialog} className="statistics-dialog" aria-labelledby="sekizle-statistics-title"
      onCancel={event => { event.preventDefault(); dialog.current?.close(); onClose() }}
      onClick={event => { if (event.target === event.currentTarget) { dialog.current?.close(); onClose() } }}>
      <header className="statistics-header">
        <h2 id="sekizle-statistics-title">Sekizle istatistikleri</h2>
        <button type="button" className="site-button site-button-ghost statistics-close" aria-label="Kapat"
          onClick={() => { dialog.current?.close(); onClose() }}>×</button>
      </header>
      <div className="statistics-content">
        <div className="statistics-filters" role="group" aria-label="Oyun modu filtresi">
          {Object.entries(modes).map(([key, label]) => (
            <button key={key} type="button" className="statistics-filter" aria-pressed={mode === key}
              onClick={() => {
                setMode(key as Mode | 'all')
                if (key === 'daily') setDifficulty('all')
              }}>{label}</button>
          ))}
        </div>
        {mode !== 'daily' && (
          <div className="statistics-filters" role="group" aria-label="Zorluk filtresi">
            {Object.entries(levels).map(([key, label]) => (
              <button key={key} type="button" className="statistics-filter" aria-pressed={difficulty === key}
                onClick={() => setDifficulty(key as Difficulty | 'all')}>{label}</button>
            ))}
          </div>
        )}
        {stats.played === 0 ? <p className="statistics-empty" role="status">Henüz tamamlanmış oyun yok.</p> : (
          <>
            <dl className="statistics-summary">
              {values.map(([label, value]) => <div className="statistics-metric" key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
            <section className="statistics-section" aria-labelledby="sekizle-distribution">
              <h3 id="sekizle-distribution">Kazanılan oyunlarda tahmin dağılımı</h3>
              <ul className="statistics-chart">
                {stats.distribution.map((count, index) => (
                  <li key={index} className="statistics-chart-row">
                    <span className="statistics-chart-label">{index + 1}</span>
                    <div className="statistics-chart-track" aria-hidden="true">
                      <div className="statistics-chart-bar" style={{ width: `${100 * count / maximum}%` }} />
                    </div>
                    <span className="statistics-chart-count">{count}</span>
                  </li>
                ))}
              </ul>
            </section>
            {(mode === 'all' || mode === 'daily') && (difficulty === 'all' || difficulty === 'medium') && (
              <section className="statistics-section" aria-labelledby="sekizle-daily-stats">
                <h3 id="sekizle-daily-stats">Günlük seriler</h3>
                <dl className="statistics-details">
                  <div className="statistics-detail"><dt>Katılım (gün)</dt><dd>{stats.dailyPlayed}</dd></div>
                  <div className="statistics-detail"><dt>Güncel / en uzun katılım</dt><dd>{stats.attendance.current} / {stats.attendance.longest}</dd></div>
                  <div className="statistics-detail"><dt>Güncel / en uzun kazanma</dt><dd>{stats.dailyWins.current} / {stats.dailyWins.longest}</dd></div>
                </dl>
              </section>
            )}
          </>
        )}
      </div>
    </dialog>
  )
}
