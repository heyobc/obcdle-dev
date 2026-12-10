import { getSupabaseClient, supabaseProject } from './supabase'
import { createPublicClient } from './createSupabaseClient'

declare const __OBCDLE_WORD_REPORT_CONNECTION__: { url: string; key: string } | null | undefined
const pagesConnection = typeof __OBCDLE_WORD_REPORT_CONNECTION__ === 'undefined' ? null : __OBCDLE_WORD_REPORT_CONNECTION__
let pagesClient: ReturnType<typeof createPublicClient> | undefined

function reportClient() {
  if (!pagesConnection) return getSupabaseClient()
  pagesClient ??= createPublicClient(pagesConnection.url, pagesConnection.key).catch(error => {
    pagesClient = undefined
    throw error
  })
  return pagesClient
}

export type WordReportGame = 'sekizle' | 'harfles'
type WordReportInput = { word: string; game: WordReportGame; dictionaryVersion: string }
const bounds = { sekizle: [5, 5], harfles: [2, 15] } as const

export function prepareWordReport(input: WordReportInput) {
  const word = input.word.trim().normalize('NFC').toLocaleLowerCase('tr-TR').normalize('NFC')
  const limits = Object.hasOwn(bounds, input.game) ? bounds[input.game] : undefined
  if (!limits || word.length < limits[0] || word.length > limits[1] ||
      !/^[abcçdefgğhıijklmnoöprsştuüvyz]+$/.test(word) ||
      !/^[a-z0-9][a-z0-9._-]{0,63}$/.test(input.dictionaryVersion)) return null
  return { ...input, word, length: word.length }
}

export const centralWordReportsEnabled = Boolean(pagesConnection) ||
  (import.meta.env.DEV && import.meta.env.VITE_WORD_REPORTS_ENABLED === 'true' && Boolean(supabaseProject))

let signingIn: Promise<boolean> | undefined

export async function sendWordReport(input: WordReportInput): Promise<'sent' | 'failed' | 'limited'> {
  const report = prepareWordReport(input)
  if (!report || !centralWordReportsEnabled || navigator.onLine === false) return 'failed'
  try {
    const client = await reportClient()
    if (!client) return 'failed'
    const { data, error } = await client.auth.getSession()
    if (error || (data.session && !data.session.user.is_anonymous)) return 'failed'
    if (!data.session) {
      signingIn ??= client.auth.signInAnonymously().then(result =>
        !result.error && Boolean(result.data.session?.user.is_anonymous),
      ).finally(() => { signingIn = undefined })
      if (!await signingIn) return 'failed'
    }
    const result = await client.rpc('submit_obcdle_word_report', {
      p_word: report.word, p_game: report.game, p_length: report.length,
      p_dictionary_version: report.dictionaryVersion,
    })
    if (result.error?.code === 'PT429') return 'limited'
    return !result.error && result.data === true ? 'sent' : 'failed'
  } catch {
    return 'failed'
  }
}
