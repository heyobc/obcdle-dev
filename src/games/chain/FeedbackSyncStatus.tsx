import { useSyncExternalStore } from 'react'
import { getFeedbackSyncStatus, retryFeedbackSync, subscribeFeedbackSync } from './feedbackSync'

export default function FeedbackSyncStatus() {
  const status = useSyncExternalStore(subscribeFeedbackSync, getFeedbackSyncStatus, () => 'idle')
  if (status === 'idle' || status === 'sent') return null
  return (
    <div className="feedback-sync">
      <p className={status === 'failed' ? 'feedback-status error' : 'feedback-status'} role="status">
        {status === 'sending' ? 'Gönderiliyor…' : 'Yerel kayıt korundu. Gönderilemedi.'}
      </p>
      {status === 'failed' && (
        <button
          type="button"
          className="site-button site-button-ghost"
          onClick={() => { void retryFeedbackSync(true) }}
        >
          Tekrar gönder
        </button>
      )}
    </div>
  )
}
