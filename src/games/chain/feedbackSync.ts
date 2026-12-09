import { getSupabaseClient, supabaseProject } from '../../lib/supabase'
import { hasTurnstileKey, requestTurnstileToken } from '../../lib/turnstile'
import type { AnswerReportInput } from './answerReports'
import { relationKey, type Vote } from './feedback'

type Operation =
  | { kind: 'puzzle'; puzzle: string; vote: Vote | null }
  | { kind: 'relation'; first: string; second: string; vote: Vote | null }
  | { kind: 'report'; first: string; second: string; puzzle: string; reason: AnswerReportInput['reason'] }

type Pending = { revision: number; operation: Operation }
type SyncStatus = 'idle' | 'sending' | 'failed' | 'sent'

const prefix = `obcdle_feedback_outbox_v1:${supabaseProject}:`
const memory = new Map<string, Pending>()
const listeners = new Set<() => void>()
let status: SyncStatus = 'idle'
let drain: Promise<void> | undefined
let lastRevision = 0
let verificationPaused = false

function setStatus(next: SyncStatus) {
  status = next
  listeners.forEach(listener => listener())
}

export function getFeedbackSyncStatus() {
  return status
}

export function subscribeFeedbackSync(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

function pendingEntries() {
  const entries = new Map<string, Pending>()
  try {
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index)
      if (!key?.startsWith(prefix)) continue
      try {
        const pending = JSON.parse(localStorage.getItem(key) ?? 'null') as Pending | null
        if (Number.isSafeInteger(pending?.revision) && pending?.operation) entries.set(key, pending)
      } catch {
        // A corrupt entry should not block other feedback.
      }
    }
  } catch {
    // Keep sending entries from memory when persistent storage is unavailable.
  }
  for (const [key, pending] of memory) {
    if ((entries.get(key)?.revision ?? 0) <= pending.revision) entries.set(key, pending)
  }
  return [...entries].sort((a, b) => a[1].revision - b[1].revision)
}

function acknowledge(key: string, revision: number) {
  if ((memory.get(key)?.revision ?? Infinity) <= revision) memory.delete(key)
  try {
    const current = JSON.parse(localStorage.getItem(key) ?? 'null') as Pending | null
    if (current?.revision === revision) localStorage.removeItem(key)
  } catch {
    // The server also deduplicates repeated deliveries.
  }
}

export function queueFeedback(operation: Operation) {
  if (!supabaseProject) return
  const target = operation.kind === 'puzzle' ? operation.puzzle : relationKey(operation.first, operation.second)
  lastRevision = Math.max(Date.now() * 1000 + Math.floor(Math.random() * 1000), lastRevision + 1)
  const key = `${prefix}${operation.kind}:${target}:${lastRevision}`
  const pending: Pending = { revision: lastRevision, operation }
  try {
    localStorage.setItem(key, JSON.stringify(pending))
    memory.delete(key)
  } catch {
    memory.set(key, pending)
  }
  void retryFeedbackSync()
}

export function queueAnswerReport(report: AnswerReportInput) {
  queueFeedback({
    kind: 'report', puzzle: report.puzzleId, reason: report.reason,
    first: report.previousWord, second: report.submittedWord,
  })
}

async function puzzleKey(id: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id))
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('')
}

function normalize(word: string) {
  return word.normalize('NFC').toLocaleLowerCase('tr-TR').trim()
}

async function deliverPending() {
  if (!pendingEntries().length) return
  setStatus('sending')
  try {
    if (!hasTurnstileKey || navigator.onLine === false) throw new Error()
    const client = await getSupabaseClient()
    if (!client) throw new Error()
    const { data, error } = await client.auth.getSession()
    if (error) throw error
    if (!data.session) {
      if (verificationPaused) throw new Error()
      verificationPaused = true
      const captchaToken = await requestTurnstileToken()
      if (!captchaToken) throw new Error()
      const result = await client.auth.signInAnonymously({ options: { captchaToken } })
      if (result.error || !result.data.session) throw new Error()
      verificationPaused = false
    }
    const attempted = new Set<string>()
    let hasFailure = false
    while (true) {
      const groups = new Map<string, ReturnType<typeof pendingEntries>>()
      for (const entry of pendingEntries()) {
        if (attempted.has(entry[0])) continue
        const target = entry[0].slice(0, entry[0].lastIndexOf(':'))
        const group = groups.get(target) ?? []
        group.push(entry)
        groups.set(target, group)
      }
      const group = groups.values().next().value
      if (!group) break
      const { operation, revision } = group[group.length - 1][1]
      group.forEach(([key]) => attempted.add(key))
      const { kind } = operation
      const args = {
        p_kind: kind,
        p_target: kind === 'puzzle' ? await puzzleKey(operation.puzzle) : normalize(operation.first),
        p_second: kind === 'puzzle' ? null : normalize(operation.second),
        p_vote: kind === 'report' ? null : operation.vote,
        p_puzzle: kind === 'report' ? await puzzleKey(operation.puzzle) : null,
        p_reason: kind === 'report' ? operation.reason : null,
        p_revision: revision,
      }
      let result = await client.rpc('submit_obcdle_feedback', args)
      if (result.error?.code === 'PT429') {
        await new Promise(resolve => setTimeout(resolve, 1100))
        result = await client.rpc('submit_obcdle_feedback', args)
      }
      if (result.error?.code === '22023') {
        hasFailure = true
        continue
      }
      if (result.error || result.data !== true) throw new Error()
      for (const [key, pending] of group) acknowledge(key, pending.revision)
    }
    setStatus(hasFailure ? 'failed' : 'sent')
  } catch {
    setStatus('failed')
  }
}

export function retryFeedbackSync(manual = false) {
  if (manual && !drain) verificationPaused = false
  if (!supabaseProject) return Promise.resolve()
  drain ??= Promise.resolve().then(() => {
    return navigator.locks
      ? navigator.locks.request(prefix, deliverPending)
      : deliverPending()
  }).catch(() => setStatus('failed')).finally(() => { drain = undefined })
  return drain
}

export function startFeedbackSync() {
  if (!supabaseProject) return
  window.addEventListener('online', () => { void retryFeedbackSync() })
  void retryFeedbackSync()
}
