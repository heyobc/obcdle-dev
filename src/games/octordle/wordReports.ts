import { isTurkishWord, normalizeWord } from './engine'

const key = 'obcdle_octordle_word_reports_v1'
export type WordReport = { word: string; dictionaryVersion: string; game: 'Sekizle' }

export function saveWordReport(input: string, dictionaryVersion: string): WordReport | null {
  const word = normalizeWord(input)
  if (!isTurkishWord(word)) return null
  const report = { word, dictionaryVersion, game: 'Sekizle' } as const
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    if (!Array.isArray(stored)) return null
    if (!stored.some(item => item?.word === word && item.dictionaryVersion === dictionaryVersion && item.game === report.game)) {
      localStorage.setItem(key, JSON.stringify([...stored, report]))
    }
    return report
  } catch {
    return null
  }
}

export function formatWordReport(report: WordReport) {
  return `${report.game} · Kelime bildirimi\nKelime: ${report.word}\nSözlük sürümü: ${report.dictionaryVersion}`
}
