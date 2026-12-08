
import { useState } from 'react'

import {
  loadFeedback,
  saveFeedback,
  relationKey,
  togglePuzzleVote,
  toggleRelationVote,
  getFeedbackStats,
  exportFeedback,
} from './feedback'

import type {
  Vote,
  FeedbackData,
  FeedbackPuzzle,
} from './feedback'

interface Props {
  puzzle: FeedbackPuzzle
}

export default function FeedbackPanel({
  puzzle,
}: Props) {

  const [feedback, setFeedback] = useState(
    loadFeedback
  )

  const [expanded, setExpanded] = useState(false)

  const [message, setMessage] = useState('')

  const puzzleVote =
    feedback.puzzleVotes[puzzle.id]?.vote

  const stats = getFeedbackStats(feedback)

  function updateFeedback(
    next: FeedbackData
  ) {

    setFeedback(next)

    const saved = saveFeedback(next)

    setMessage(
      saved
        ? 'Değerlendirmen kaydedildi.'
        : 'Tarayıcıya kaydedilemedi. JSON olarak dışarı aktarabilirsin.'
    )
  }

  function votePuzzle(vote: Vote) {

    updateFeedback(
      togglePuzzleVote(
        feedback,
        puzzle,
        vote
      )
    )
  }

  function voteRelation(
    first: string,
    second: string,
    vote: Vote
  ) {

    updateFeedback(
      toggleRelationVote(
        feedback,
        first,
        second,
        vote
      )
    )
  }

  return (

    <section className="feedback-panel">

      <h3>Bu bulmacayı beğendin mi?</h3>

      <p className="rating-description">
        Değerlendirmelerin oyun kalitesini
        geliştirmemize yardımcı olur.
      </p>

      <div className="puzzle-rating">

        <button
          type="button"
          className={
            `vote-button like-button ${
              puzzleVote === 'like'
                ? 'selected'
                : ''
            }`
          }
          aria-pressed={puzzleVote === 'like'}
          onClick={() => votePuzzle('like')}
        >
          👍 Beğendim
        </button>

        <button
          type="button"
          className={
            `vote-button dislike-button ${
              puzzleVote === 'dislike'
                ? 'selected'
                : ''
            }`
          }
          aria-pressed={puzzleVote === 'dislike'}
          onClick={() => votePuzzle('dislike')}
        >
          👎 Beğenmedim
        </button>

      </div>

      <button
        type="button"
        className="relation-toggle"
        aria-expanded={expanded}
        onClick={() =>
          setExpanded(previous => !previous)
        }
      >
        {expanded
          ? 'Bağlantıları gizle ▲'
          : 'Bağlantıları ayrı ayrı değerlendir ▼'}
      </button>

      {expanded && (

        <div className="relation-ratings">

          {puzzle.solution
            .slice(0, -1)
            .map((first, index) => {

              const second =
                puzzle.solution[index + 1]

              const key = relationKey(
                first,
                second
              )

              const currentVote =
                feedback.relationVotes[key]?.vote

              return (

                <div
                  className="relation-rating-row"
                  key={key}
                >

                  <span className="relation-label">

                    {first.toLocaleUpperCase(
                      'tr-TR'
                    )}

                    <span className="relation-arrow">
                      →
                    </span>

                    {second.toLocaleUpperCase(
                      'tr-TR'
                    )}

                  </span>

                  <div className="relation-vote-actions">

                    <button
                      type="button"
                      className={
                        `vote-button small-vote like-button ${
                          currentVote === 'like'
                            ? 'selected'
                            : ''
                        }`
                      }
                      aria-label={`${first} ${second} bağlantısını beğen`}
                      aria-pressed={
                        currentVote === 'like'
                      }
                      onClick={() =>
                        voteRelation(
                          first,
                          second,
                          'like'
                        )
                      }
                    >
                      👍
                    </button>

                    <button
                      type="button"
                      className={
                        `vote-button small-vote dislike-button ${
                          currentVote === 'dislike'
                            ? 'selected'
                            : ''
                        }`
                      }
                      aria-label={`${first} ${second} bağlantısını beğenme`}
                      aria-pressed={
                        currentVote === 'dislike'
                      }
                      onClick={() =>
                        voteRelation(
                          first,
                          second,
                          'dislike'
                        )
                      }
                    >
                      👎
                    </button>

                  </div>

                </div>
              )
            })}

        </div>
      )}

      {message && (

        <p
          className="feedback-status"
          aria-live="polite"
        >
          {message}
        </p>
      )}

      <div className="feedback-summary">

        <div>
          <span>Beğenilen bulmaca</span>
          <strong>{stats.likedPuzzles}</strong>
        </div>

        <div>
          <span>Beğenilen bağlantı</span>
          <strong>{stats.likedRelations}</strong>
        </div>

      </div>

      <button
        type="button"
        className="export-feedback-button"
        onClick={() => exportFeedback(feedback)}
      >
        Geri bildirimleri dışarı aktar
      </button>

    </section>
  )
}
