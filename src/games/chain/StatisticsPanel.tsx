
import {
  useEffect,
  useRef,
  useState,
} from 'react'

import {
  getStatistics,
  type ModeFilter,
  type DifficultyFilter,
} from './statistics'

interface StatisticsPanelProps {
  onClose: () => void
}

const MODE_OPTIONS: {
  value: ModeFilter
  label: string
}[] = [
  { value: 'all', label: 'Tümü' },
  { value: 'classic', label: 'Klasik' },
  { value: 'unlimited', label: 'Sınırsız' },
  { value: 'daily', label: 'Günlük' },
]

const DIFFICULTY_OPTIONS: {
  value: DifficultyFilter
  label: string
}[] = [
  { value: 'all', label: 'Tümü' },
  { value: 'easy', label: 'Kolay' },
  { value: 'medium', label: 'Orta' },
  { value: 'hard', label: 'Zor' },
]

export default function StatisticsPanel({
  onClose,
}: StatisticsPanelProps) {

  const [mode, setMode] =
    useState<ModeFilter>('all')

  const [difficulty, setDifficulty] =
    useState<DifficultyFilter>('all')

  const dialogRef =
    useRef<HTMLDialogElement>(null)

  const statistics = getStatistics(
    mode,
    mode === 'daily' ? 'all' : difficulty
  )

  useEffect(() => {

    const dialog = dialogRef.current

    dialog?.showModal()

    return () => {
      dialog?.close()
    }

  }, [])

  const maximumDistribution = Math.max(
    1,
    ...Object.values(statistics.lifeDistribution)
  )

  const mainStats = [
    { value: statistics.played, label: 'Oynanan' },
    { value: `${statistics.winRate}%`, label: 'Kazanma' },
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
    { label: 'Galibiyette ortalama can', value: statistics.averageRemainingLives },
  ]

  return (
    <dialog
      ref={dialogRef}
      className="statistics-dialog"
      aria-labelledby="statistics-title"
      onCancel={event => {
        event.preventDefault()
        onClose()
      }}
      onClick={event => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <section className="statistics-panel">

        <header className="statistics-header">
          <h2 id="statistics-title">İstatistikler</h2>

          <button
            className="statistics-close"
            type="button"
            onClick={onClose}
            aria-label="İstatistikleri kapat"
            autoFocus
          >
            ×
          </button>
        </header>

        <div
          className="statistics-filters"
          role="group"
          aria-label="Oyun modu filtresi"
        >
          {MODE_OPTIONS.map(option => (
            <button
              key={option.value}
              type="button"
              aria-pressed={mode === option.value}
              className={
                mode === option.value
                  ? 'statistics-filter active'
                  : 'statistics-filter'
              }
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
          <div
            className="statistics-filters"
            role="group"
            aria-label="Zorluk filtresi"
          >
            {DIFFICULTY_OPTIONS.map(option => (
              <button
                key={option.value}
                type="button"
                aria-pressed={difficulty === option.value}
                className={
                  difficulty === option.value
                    ? 'statistics-filter active'
                    : 'statistics-filter'
                }
                onClick={() => setDifficulty(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        )}

        <div className="statistics-summary">
          {mainStats.map(item => (
            <div
              className="statistics-metric"
              key={item.label}
            >
              <strong>{item.value}</strong>
              <span>{item.label}</span>
            </div>
          ))}
        </div>

        {statistics.played === 0 ? (
          <p className="statistics-empty">
            Henüz tamamlanmış oyun yok.
          </p>
        ) : (
          <>
            <section className="statistics-section">

              <h3>Kalan can dağılımı</h3>

              <div className="statistics-chart">
                {[6, 5, 4, 3, 2, 1].map(life => {

                  const count =
                    statistics.lifeDistribution[life] ?? 0

                  const percentage =
                    (count / maximumDistribution) * 100

                  return (
                    <div
                      key={life}
                      className="statistics-chart-row"
                    >
                      <span>{life}</span>

                      <div className="statistics-chart-track">
                        <div
                          className={
                            count > 0
                              ? 'statistics-chart-bar'
                              : 'statistics-chart-bar empty'
                          }
                          style={{
                            width: count > 0
                              ? `${percentage}%`
                              : '24px',
                          }}
                        >
                          {count}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>

            <section className="statistics-section">
              <h3>Detaylar</h3>

              <div className="statistics-details">
                {extraStats.map(item => (
                  <div
                    className="statistics-detail"
                    key={item.label}
                  >
                    <span>{item.label}</span>
                    <strong>{item.value}</strong>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}

      </section>
    </dialog>
  )
}
