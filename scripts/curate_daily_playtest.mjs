import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'vite'

const out = name => new URL('../data/processed/' + name, import.meta.url)
const read = async name => JSON.parse(await readFile(out(name + '.json'), 'utf8'))
const graph = await read('stage39_6_experimental_graph')
const catalog = (await read('stage39_6_experimental_puzzles')).filter(p => p.difficulty === 'medium')
const reviews = await read('stage39_8_editorial_selection')
const quarantine = new Set((await readFile(out('stage39_4_quarantine.csv'), 'utf8'))
  .trim().split(/\r?\n/).slice(1).map(line => line.split(';').slice(0, 2).join(' ')))
const calendarCode = await readFile(new URL('../src/games/chain/dailyChallenge.ts', import.meta.url), 'utf8')
const scheduled = new Set([...calendarCode.match(/const DAILY_CHAINS = \[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]))
const vite = await createServer({
  configFile: false, appType: 'custom', logLevel: 'silent',
  cacheDir: 'node_modules/.vite-daily-curation',
  server: { middlewareMode: true, watch: null, ws: false },
  plugins: [{
    name: 'daily-review-graph',
    enforce: 'pre',
    load(id) {
      if (id.endsWith('/answer_graph.json?raw')) return 'export default ' + JSON.stringify(JSON.stringify(graph))
    },
  }],
})

try {
  const { generalVerbCount, puzzleOverlap, playtestDiversityPenalty } =
    await vite.ssrLoadModule('/src/games/chain/puzzleDiversity.ts')
  const engine = await vite.ssrLoadModule('/src/games/chain/answerEngine.ts')
  function completePaths(prefix, clues) {
    if (prefix.length === clues.length) return [prefix]
    return (graph.trusted[prefix.at(-1)] ?? []).filter(word =>
      !prefix.includes(word) && engine.matchesClue(word, clues[prefix.length]),
    ).flatMap(word => completePaths([...prefix, word], clues))
  }

  const pool = []
  for (const { id, estimatedDifficulty } of reviews) {
    const puzzle = catalog.find(item => item.id === id)
    assert.ok(puzzle && engine.isTrustedChain(puzzle.solution, 5))
    const chain = puzzle.solution
    assert.ok(!scheduled.has(chain.join(' ')))
    const clues = engine.createClues(chain, 'medium')
    const paths = completePaths(chain.slice(0, 1), clues)
    for (const path of paths) {
      assert.ok(path.slice(1).every((word, i) => !quarantine.has(path[i] + ' ' + word)))
      const row = path.findIndex((word, i) => word !== chain[i])
      if (row < 0) continue
      const answer = engine.evaluateAnswer({
        answer: path[row], activeRow: row, clues, currentSolution: chain, fixedPrefix: clues[row].firstLetter,
      })
      assert.equal(answer.status, 'alternative')
      assert.ok(paths.some(candidate => candidate.join(' ') === answer.solution.join(' ')))
    }
    pool.push({
      id, chain, estimatedDifficulty, difficulty: 'medium', mistakeLimit: 6, clues,
      relations: chain.slice(1).map((word, i) => ({
        phrase: chain[i] + ' ' + word,
        review: 'Gösterilen yönde bağımsız doğal ifade olarak değerlendirildi.',
      })),
      alternatives: paths.filter(path => path.join(' ') !== chain.join(' ')),
      review: 'ai_reviewed', humanReview: 'pending', distribution: 'pending_review',
      genericVerbs: generalVerbCount(chain),
    })
  }
  assert.equal(new Set(pool.map(item => item.chain.join(' '))).size, pool.length)

  const family = (a, b) => puzzleOverlap(a.chain, b.chain).family
  for (const item of pool) item.family = pool.filter(other => other !== item && family(item, other)).map(other => other.id)
  function schedule(items) {
    const remaining = [...items]
    const result = []
    while (remaining.length) {
      const recent = result.slice(-15).reverse()
      const band = ['rahat', 'dengeli', 'yoğun'][result.length % 3]
      const rank = item =>
        playtestDiversityPenalty(item.chain, recent.map(day => day.chain)) +
        (item.estimatedDifficulty === band ? 0 : 40) -
        12 * remaining.filter(other => other !== item && family(item, other)).length
      const [next] = remaining.sort((a, b) => rank(a) - rank(b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).splice(0, 1)
      result.push(next)
    }
    return result.map((item, index) => ({
      day: index + 1,
      date: new Date(Date.UTC(2027, 0, index + 1)).toISOString().slice(0, 10),
      ...item,
    }))
  }
  const days = schedule(pool)
  assert.deepEqual(days, schedule([...pool].reverse()))
  const adjacent = days.slice(1).filter((day, i) => family(day, days[i])).length
  const near = days.filter((day, i) => days.slice(Math.max(0, i - 4), i).some(other => family(day, other))).length
  const starts = days.filter((day, i) => days.slice(Math.max(0, i - 4), i).some(other => day.chain[0] === other.chain[0])).length
  assert.equal(adjacent, 0)
  assert.equal(near, 0)
  assert.equal(starts, 0)
  const report = days.slice(0, 30).flatMap(day => [
    day.day + '. **' + day.chain.join(' → ') + '**',
    '   - Örnek tarih ' + day.date + '. Tahmini tempo ' + day.estimatedDifficulty + '.',
    '   - Bağlantılar ' + day.relations.map(item => item.phrase).join(' · ') + '.',
    '   - Alternatif ' + (day.alternatives.map(chain => chain.join(' → ')).join(' / ') || 'Bulunmadı') + '.',
    '   - Benzer aday günleri ' + (days.filter(other => day.family.includes(other.id)).map(other => other.day).join(', ') || 'Yok') + '. İnsan incelemesi ve yayın izni bekliyor.',
    '',
  ])
  await writeFile(out('stage39_8_daily_candidates.json'), JSON.stringify(days, null, 2) + '\n')
  await writeFile(out('stage39_8_daily_review.md'), '# Günlük bulmaca incelemesi · İlk 30 aday\n\n' + report.join('\n'))
  console.log(JSON.stringify({
    candidates: days.length, alternatives: days.filter(day => day.alternatives.length).length,
    adjacentFamily: adjacent, familyWithin4: near, sameStartWithin4: starts,
    bands: Object.fromEntries(['rahat', 'dengeli', 'yoğun'].map(band => [
      band, days.filter(day => day.estimatedDifficulty === band).length,
    ])),
  }))
} finally {
  await vite.close()
}
