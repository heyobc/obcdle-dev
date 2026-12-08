
import { useState } from 'react'

import {
  hasAnswerReport,
  submitAnswerReport,
  type AnswerReportInput,
} from './answerReports'

interface AnswerReportButtonProps {
  report: AnswerReportInput
}

export default function AnswerReportButton({
  report,
}: AnswerReportButtonProps) {

  const [submitted, setSubmitted] = useState(
    () =>
      hasAnswerReport(
        report.previousWord,
        report.submittedWord
      )
  )

  const [message, setMessage] =
    useState('')

  const [hasError, setHasError] =
    useState(false)

  function handleReport() {

    const result = submitAnswerReport(report)

    switch (result) {

      case 'success':

        setSubmitted(true)
        setHasError(false)
        setMessage('Bildirimin kaydedildi.')

        break

      case 'duplicate':

        setSubmitted(true)
        setHasError(false)
        setMessage('Bu cevap daha önce bildirildi.')

        break

      case 'invalid':

        setHasError(true)
        setMessage('Bu cevap bildirilemiyor.')

        break

      case 'storage_error':

        setHasError(true)
        setMessage('Bildirim kaydedilemedi. Tekrar dene.')

        break
    }
  }

  return (

    <div className="answer-report-area">

      {!submitted && (

        <button
          type="button"
          className="answer-report-button"
          onClick={handleReport}
        >

          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V4s-1 1-4 1-5-2-8-2-4 1-4 1z" />
            <path d="M4 22V15" />
          </svg>

          Cevabı bildir

        </button>

      )}

      {(message || submitted) && (

        <p
          className={
            hasError
              ? 'answer-report-message error'
              : 'answer-report-message success'
          }
          role="status"
        >

          {message || 'Bu cevap daha önce bildirildi.'}

        </p>

      )}

    </div>
  )
}
