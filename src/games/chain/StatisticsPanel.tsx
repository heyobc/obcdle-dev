import { useEffect, useRef, useState } from 'react'
import { getStatistics, type ModeFilter, type DifficultyFilter } from './statistics'
import './StatisticsPanel.css'

const MODE_OPTIONS = [
  { value: 'all', label: 'Tümü' },
  { value: 'classic', label: 'Klasik' },
  { value: 'unlimited', label: 'Sınırsız' },
  { value: 'daily', label: 'Günlük' },
] as const

const DIFFICULTY_OPTIONS = [
  { value: 'all', label: 'Tümü' },
  { value: 'easy', label: 'Kolay' },
  { value: 'medium', label: 'Orta' },
  { value: 'hard', label: 'Zor' },
] as const

export default function StatisticsPanel({ onClose }: { onClose: () => void }) {
  const [mode, setMode] = useState<ModeFilter>('all')
  const [difficulty, setDifficulty] = useState<DifficultyFilter>('all')
  const dialogRef = useRef<HTMLDialogElement>(null)
  const statistics = getStatistics(mode, mode === 'daily' ? 'all' : difficulty)

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  const distribution = Object.entries(statistics.lifeDistribution)
    .sort(([first], [second]) => Number(second) - Number(first))
  const maximumDistribution = Math.max(1, ...distribution.map(([, count]) => count))

  const mainStats = [
    { value: statistics.played, label: 'Oynanan oyun' },
    { value: `%${statistics.winRate}`, label: 'Kazanma oranı' },
    { value: statistics.currentStreak, label: 'Güncel seri' },
    { value: statistics.bestStreak, label: 'En iyi seri' },
  ]

  const extraStats = [
    { label: 'Kazanılan oyun', value: statistics.won },
    { label: 'Kaybedilen oyun', value: statistics.lost },
    { label: 'Hatasız oyun', value: statistics.perfectGames },
    { label: 'Çözülen kelime', value: statistics.totalSolvedWords },
    { label: 'Kullanılan ipucu', value: statistics.totalHints },
    { label: 'Alternatif doğru cevap', value: statistics.totalAlternativeAnswers },
    { label: 'Toplam hata', value: statistics.totalMistakes },
    { label: 'Galibiyette ortalama can', value: statistics.averageRemainingLives.toLocaleString('tr-TR') },
  ]

  function closePanel() {
    dialogRef.current?.close()
    onClose()
  }

  return (
    <dialog
      ref={dialogRef}
      className="statistics-dialog"
      aria-labelledby="statistics-title"
      onCancel={event => {
        event.preventDefault()
        closePanel()
      }}
      onClick={event => {
        if (event.target !== event.currentTarget) return

        const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect()
        if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
          closePanel()
        }
      }}
    >
      <header className="statistics-header">
        <h2 id="statistics-title">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 4v16h16M8 15v-3m5 3V8m5 7V5" />
          </svg>
          İstatistikler
        </h2>
        <button
          className="site-button site-button-ghost statistics-close"
          type="button"
          onClick={closePanel}
          aria-label="İstatistikleri kapat"
          autoFocus
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>
      </header>

      <div className="statistics-content">
        <div className="statistics-filters" role="group" aria-label="Oyun modu filtresi">
          {MODE_OPTIONS.map(option => (
            <button
              key={option.value}
              type="button"
              aria-pressed={mode === option.value}
              className="statistics-filter"
              onClick={() => {
                setMode(option.value)
                setDifficulty('all')
              }}
            >
              {option.label}
            </button>
          ))}
        </div>

        {mode !== 'daily' && (
          <div className="statistics-filters" role="group" aria-label="Zorluk filtresi">
            {DIFFICULTY_OPTIONS.map(option => (
              <button
                key={option.value}
                type="button"
                aria-pressed={difficulty === option.value}
                className="statistics-filter"
                onClick={() => setDifficulty(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        )}

        {statistics.played === 0 ? (
          <p className="statistics-empty" role="status">Henüz tamamlanmış oyun yok.</p>
        ) : (
          <>
            <dl className="statistics-summary" aria-label="Oyun istatistikleri">
              {mainStats.map(({ label, value }) => (
                <div className="statistics-metric" key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>

            <section className="statistics-section" aria-labelledby="statistics-lives-title">
              <h3 id="statistics-lives-title">Kalan can dağılımı</h3>
              <ul className="statistics-chart">
                {distribution.map(([life, count]) => (
                  <li className="statistics-chart-row" key={life}>
                    <span className="statistics-chart-label">
                      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path d="M12 20.5 4.5 13a4.7 4.7 0 0 1 6.6-6.6l.9.9.9-.9a4.7 4.7 0 0 1 6.6 6.6Z" />
                      </svg>
                      {life} can
                    </span>
                    <div className="statistics-chart-track" aria-hidden="true">
                      <div className="statistics-chart-bar" style={{ width: `${(count / maximumDistribution) * 100}%` }} />
                    </div>
                    <span className="statistics-chart-count">{count}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="statistics-section" aria-labelledby="statistics-detail-title">
              <h3 id="statistics-detail-title">Detaylar</h3>
              <dl className="statistics-details">
                {extraStats.map(({ label, value }) => (
                  <div className="statistics-detail" key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </>
        )}
      </div>
    </dialog>
  )
}
