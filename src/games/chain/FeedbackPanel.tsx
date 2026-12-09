import { useState } from 'react'
import {
  loadFeedback,
  saveFeedback,
  relationKey,
  togglePuzzleVote,
  toggleRelationVote,
  type Vote,
  type FeedbackData,
  type FeedbackPuzzle,
} from './feedback'
import { queueFeedback } from './feedbackSync'
import FeedbackSyncStatus from './FeedbackSyncStatus'
import './FeedbackPanel.css'

const voteOptions = [
  { vote: 'like', label: 'Beğendim' },
  { vote: 'dislike', label: 'Beğenmedim' },
] as const

const statusMessages = {
  saved: 'Teşekkürler!',
  removed: 'Değerlendirmen geri alındı.',
  error: 'Oy verilemedi. Tekrar dene.',
}

function VoteIcon({ vote }: { vote: Vote }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <g transform={vote === 'dislike' ? 'rotate(180 12 12)' : undefined}>
        <path d="M8 20H5a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3m0 9h9a2 2 0 0 0 2-1.6l1.4-6.5a2 2 0 0 0-2-2.4H15v-4A1.5 1.5 0 0 0 13.5 4L8 11m0 9v-9" />
      </g>
    </svg>
  )
}

export default function FeedbackPanel({ puzzle }: { puzzle: FeedbackPuzzle }) {
  const [feedback, setFeedback] = useState(loadFeedback)
  const [status, setStatus] = useState<keyof typeof statusMessages | null>(null)
  const puzzleVote = feedback.puzzleVotes[puzzle.id]?.vote

  function updateFeedback(next: FeedbackData, operation: Parameters<typeof queueFeedback>[0], removed: boolean) {
    if (!saveFeedback(next)) {
      setStatus('error')
      return
    }

    setFeedback(next)
    queueFeedback(operation)
    setStatus(removed ? 'removed' : 'saved')
  }

  return (
    <section className="feedback-panel" aria-labelledby="puzzle-feedback-title">
      <h3 id="puzzle-feedback-title">Bu bulmaca nasıldı?</h3>
      <div className="puzzle-rating" role="group" aria-label="Bulmaca değerlendirmesi">
        {voteOptions.map(({ vote, label }) => (
          <button
            key={vote}
            type="button"
            className={`vote-button ${vote}-button`}
            aria-pressed={puzzleVote === vote}
            onClick={() => updateFeedback(
              togglePuzzleVote(feedback, puzzle, vote),
              { kind: 'puzzle', puzzle: puzzle.id, vote: puzzleVote === vote ? null : vote },
              puzzleVote === vote,
            )}
          >
            <VoteIcon vote={vote} />
            <span>{label}</span>
            {puzzleVote === vote && <span className="vote-check" aria-hidden="true">✓</span>}
          </button>
        ))}
      </div>

      <details className="relation-ratings">
        <summary>Bağlantıları değerlendir</summary>
        <ul>
          {puzzle.solution.slice(0, -1).map((first, index) => {
            const second = puzzle.solution[index + 1]
            const key = relationKey(first, second)
            const currentVote = feedback.relationVotes[key]?.vote

            return (
              <li key={index} className="relation-rating-row">
                <span className="relation-label">
                  <span>{first.toLocaleUpperCase('tr-TR')}</span>
                  <span className="relation-arrow" aria-hidden="true">→</span>
                  <span>{second.toLocaleUpperCase('tr-TR')}</span>
                </span>
                <div className="relation-vote-actions" role="group" aria-label={`${first} ve ${second} bağlantısı`}>
                  {voteOptions.map(({ vote, label }) => (
                    <button
                      key={vote}
                      type="button"
                      className={`vote-button small-vote ${vote}-button`}
                      aria-label={label}
                      aria-pressed={currentVote === vote}
                      onClick={() => updateFeedback(
                        toggleRelationVote(feedback, first, second, vote),
                        { kind: 'relation', first, second, vote: currentVote === vote ? null : vote },
                        currentVote === vote,
                      )}
                    >
                      <VoteIcon vote={vote} />
                      {currentVote === vote && <span className="vote-check" aria-hidden="true">✓</span>}
                    </button>
                  ))}
                </div>
              </li>
            )
          })}
        </ul>
      </details>

      <p className={status === 'error' ? 'feedback-status error' : 'feedback-status'} role="status">
        {status && statusMessages[status]}
      </p>
      <FeedbackSyncStatus />
    </section>
  )
}
