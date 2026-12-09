import { useState } from 'react'
import {
  hasAnswerReport,
  submitAnswerReport,
  type AnswerReportInput,
  type ReportResult,
} from './answerReports'
import { queueAnswerReport } from './feedbackSync'
import FeedbackSyncStatus from './FeedbackSyncStatus'
import './FeedbackPanel.css'

const resultMessages: Record<ReportResult, string> = {
  success: 'Bildirim bu cihazda kaydedildi.',
  duplicate: 'Bu cevap daha önce bildirildi.',
  invalid: 'Bu cevap bildirilemiyor.',
  storage_error: 'Bildirim gönderilemedi. Tekrar dene.',
}

export default function AnswerReportButton({ report }: { report: AnswerReportInput }) {
  const [result, setResult] = useState<ReportResult | null>(
    () => hasAnswerReport(report.previousWord, report.submittedWord) ? 'duplicate' : null,
  )
  const submitted = result === 'success' || result === 'duplicate'

  function submit() {
    const next = submitAnswerReport(report)
    setResult(next)
    if (next === 'success') queueAnswerReport(report)
  }

  return (
    <div className="answer-report-area">
      {!submitted && (
        <button
          type="button"
          className="site-button site-button-ghost answer-report-button"
          onClick={submit}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V4s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22V15" />
          </svg>
          Cevabı bildir
        </button>
      )}

      <p className={result && !submitted ? 'answer-report-message error' : 'answer-report-message'} role="status">
        {result && (
          <>
            <span aria-hidden="true">{submitted ? '✓' : '!'}</span>
            {resultMessages[result]}
          </>
        )}
      </p>
      <FeedbackSyncStatus />
    </div>
  )
}
