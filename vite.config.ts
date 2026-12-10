import { existsSync, readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'
import { sekizleDictionary } from './scripts/sekizleDictionary.ts'

const playtestData = {
  'answer_graph.json': 'stage39_6_experimental_graph.json',
  'puzzles_playable.json': 'stage39_6_experimental_puzzles.json',
}

export default defineConfig(({ command, isPreview, mode }) => {
  const pages = mode === 'pages'
  const pagesDictionary = fileURLToPath(new URL('./release/sekizle-dictionary/', import.meta.url))
  const sekizlePages = pages && (command === 'build' || isPreview === true) && existsSync(`${pagesDictionary}manifest.json`)
  const reportEnabled = sekizlePages && process.env.VITE_WORD_REPORTS_ENABLED === 'true'
  let reportConnection: { url: string; key: string } | null = null
  if (reportEnabled) {
    const url = URL.parse(process.env.VITE_SUPABASE_URL ?? '')
    const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ?? ''
    if (!url || url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' ||
        url.search || url.hash || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) {
      throw new Error('Sekizle Pages: HTTPS project URL and publishable Supabase key required')
    }
    reportConnection = { url: url.origin, key }
  }
  const pagesCalendar = pages && command === 'build'
    ? readFileSync(new URL('./release/pages/src/games/chain/dailyChallenge.ts', import.meta.url), 'utf8')
    : undefined
  const calendarLiterals = [/^const START_DATE = '[0-9-]+'$/m, /^const DAILY_CHAINS = \[([\s\S]*?)^\]/m]
  const local = command === 'serve' && !isPreview
  const original = local && mode === 'original'
  const reviewedOriginal = original
    ? ['original-2026-12-09-rc3', 'original-2026-12-09-rc2'].find(version =>
        existsSync(new URL(`./data/processed/${version}/snapshot.json`, import.meta.url)),
      )
    : undefined
  const playtest = original || (local && mode === 'playtest')
  return {
    base: '/obcdle/',
    define: {
      __OBCDLE_PAGES__: JSON.stringify(pages),
      __OBCDLE_PLAYTEST__: JSON.stringify(playtest),
      __OBCDLE_ORIGINAL__: JSON.stringify(original),
      __OBCDLE_SEKIZLE_PAGES__: JSON.stringify(sekizlePages),
      __OBCDLE_WORD_REPORT_CONNECTION__: JSON.stringify(reportConnection),
    },
    plugins: [
      react(),
      ...(sekizlePages && command === 'build' ? [sekizleDictionary(pagesDictionary, true)] : []),
      ...(local && mode === 'sekizle' ? [sekizleDictionary(fileURLToPath(
        new URL('./data/processed/lexicon_production_rc4/', import.meta.url),
      ))] : []),
      ...(playtest || pagesCalendar ? [{
        name: 'obcdle-content-source',
        enforce: 'pre' as const,
        transform(source: string, id: string) {
          const file = id.replaceAll('\\', '/').split('/').pop()
          if (pagesCalendar && id.replaceAll('\\', '/').endsWith('/src/lib/supabase.ts')) {
            return 'export const supabaseProject = null; export const getSupabaseClient = async () => null'
          }
          if (pagesCalendar && id.replaceAll('\\', '/').endsWith('/src/lib/turnstile.ts')) {
            return 'export const hasTurnstileKey = false; export const requestTurnstileToken = async () => { throw new Error() }'
          }
          if (pagesCalendar && file === 'dailyChallenge.ts') {
            return calendarLiterals.reduce((code, pattern) => {
              const value = pagesCalendar.match(pattern)?.[0]
              if (!value || !pattern.test(code)) throw new Error('Missing Pages daily calendar literals')
              return code.replace(pattern, () => value)
            }, source)
          }
          if (file !== 'answerEngine.ts' && file !== 'ChainGame.tsx') return
          let code = source
          for (const [normal, experimental] of Object.entries(playtestData)) {
            const path = `../../../data/processed/${normal}`
            if (pagesCalendar) {
              const file = new URL(`./release/pages/data/processed/${normal}`, import.meta.url)
              if (!existsSync(file)) throw new Error(`Missing Pages data: ${normal}`)
              code = code.replaceAll(path, `../../../release/pages/data/processed/${normal}`)
              continue
            }
            code = original
              ? code.replaceAll(path, `../../../data/processed/${reviewedOriginal ? reviewedOriginal + '/' : 'obcdle_original_'}${normal === 'answer_graph.json' ? 'answer_graph.json' : 'puzzles.json'}`)
              : code.replace(path, `../../../data/processed/${experimental}`)
          }
          return code === source ? undefined : { code, map: null }
        },
      }] : []),
    ],
  }
})
