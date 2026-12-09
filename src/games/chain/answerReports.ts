import { chainStorageKey } from './playtest'

import type { Difficulty } from './answerEngine'
import type { GameMode } from './gameSession'

export type ReportReason =
  | 'unknown'
  | 'unverified'
  | 'dead_end'
  | 'search_limit'

export interface AnswerReportInput {
  previousWord: string
  submittedWord: string
  expectedWord: string
  puzzleId: string
  difficulty: Difficulty
  mode: GameMode
  solution: string[]
  activeRow: number
  reason: ReportReason
}

export interface AnswerReport extends AnswerReportInput {
  id: string
  createdAt: number
  status: 'pending'
}

interface ReportData {
  version: 1
  reports: AnswerReport[]
}

export type ReportResult =
  | 'success'
  | 'duplicate'
  | 'invalid'
  | 'storage_error'

const STORAGE_KEY =
  chainStorageKey('obcdle_chain_answer_reports_v1')

const WORD_PATTERN =
  /^[abcçdefgğhıijklmnoöprsştuüvyz]+$/

function normalizeWord(word: string): string {
  return word
    .normalize('NFC')
    .toLocaleLowerCase('tr-TR')
    .trim()
}

function createReportId(
  previousWord: string,
  submittedWord: string
): string {

  return JSON.stringify([
    normalizeWord(previousWord),
    normalizeWord(submittedWord),
  ])
}

function isValidReport(
  value: unknown
): value is AnswerReport {

  if (!value || typeof value !== 'object') {
    return false
  }

  const report = value as AnswerReport

  return (
    typeof report.id === 'string' &&
    typeof report.previousWord === 'string' &&
    typeof report.submittedWord === 'string' &&
    typeof report.expectedWord === 'string' &&
    WORD_PATTERN.test(report.previousWord) &&
    WORD_PATTERN.test(report.submittedWord) &&
    typeof report.puzzleId === 'string' &&
    Array.isArray(report.solution) &&
    report.solution.every(
      word => typeof word === 'string'
    ) &&
    Number.isInteger(report.activeRow) &&
    report.activeRow >= 1 &&
    report.activeRow < report.solution.length &&
    ['easy', 'medium', 'hard']
      .includes(report.difficulty) &&
    ['classic', 'unlimited', 'daily']
      .includes(report.mode) &&
    [
      'unknown',
      'unverified',
      'dead_end',
      'search_limit',
    ].includes(report.reason) &&
    Number.isFinite(report.createdAt) &&
    report.status === 'pending'
  )
}

// ==========================================
// LOAD REPORTS
// ==========================================

export function loadAnswerReports(): AnswerReport[] {

  try {

    const raw = localStorage.getItem(STORAGE_KEY)

    if (!raw) return []

    const data = JSON.parse(raw) as ReportData

    if (
      data.version !== 1 ||
      !Array.isArray(data.reports)
    ) {
      return []
    }

    return data.reports.filter(isValidReport)

  } catch {
    return []
  }
}

// ==========================================
// SAVE REPORTS
// ==========================================

function saveAnswerReports(
  reports: AnswerReport[]
): boolean {

  try {

    const data: ReportData = {
      version: 1,
      reports,
    }

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(data)
    )

    return true

  } catch {
    return false
  }
}

// ==========================================
// DUPLICATE CHECK
// ==========================================

export function hasAnswerReport(
  previousWord: string,
  submittedWord: string
): boolean {

  const id = createReportId(
    previousWord,
    submittedWord
  )

  return loadAnswerReports().some(
    report => report.id === id
  )
}

// ==========================================
// CREATE REPORT
// ==========================================

export function submitAnswerReport(
  input: AnswerReportInput
): ReportResult {

  const previousWord =
    normalizeWord(input.previousWord)

  const submittedWord =
    normalizeWord(input.submittedWord)

  if (
    !WORD_PATTERN.test(previousWord) ||
    !WORD_PATTERN.test(submittedWord) ||
    previousWord === submittedWord
  ) {
    return 'invalid'
  }

  const reports = loadAnswerReports()

  const id = createReportId(
    previousWord,
    submittedWord
  )

  if (
    reports.some(report => report.id === id)
  ) {
    return 'duplicate'
  }

  const report: AnswerReport = {
    ...input,
    previousWord,
    submittedWord,
    solution: [...input.solution],
    id,
    createdAt: Date.now(),
    status: 'pending',
  }

  if (!isValidReport(report)) {
    return 'invalid'
  }

  reports.push(report)

  return saveAnswerReports(reports)
    ? 'success'
    : 'storage_error'
}

// ==========================================
// REPORT STATISTICS
// ==========================================

export function getReportStats() {

  const reports = loadAnswerReports()

  return {
    total: reports.length,

    unknown: reports.filter(
      report => report.reason === 'unknown'
    ).length,

    unverified: reports.filter(
      report => report.reason === 'unverified'
    ).length,

    deadEnd: reports.filter(
      report => report.reason === 'dead_end'
    ).length,

    searchLimit: reports.filter(
      report => report.reason === 'search_limit'
    ).length,
  }
}

// ==========================================
// EXPORT REPORTS
// ==========================================

export function exportAnswerReports(): void {

  const reports = loadAnswerReports()

  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    total: reports.length,
    reports,
  }

  const blob = new Blob(
    [JSON.stringify(payload, null, 2)],
    { type: 'application/json' }
  )

  const url = URL.createObjectURL(blob)

  const link = document.createElement('a')

  link.href = url
  link.download = 'obcdle-answer-reports.json'

  document.body.appendChild(link)

  link.click()

  link.remove()

  window.setTimeout(() => {
    URL.revokeObjectURL(url)
  }, 1000)
}
