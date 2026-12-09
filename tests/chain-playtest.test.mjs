import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { build, createServer } from 'vite'

const data = name => readFile(new URL(`../data/processed/${name}.json`, import.meta.url), 'utf8').then(JSON.parse)
const marker = 'stage39_6_playtest'
const chainPath = name => `/src/games/chain/${name}.ts`
const server = mode => createServer({
  mode, logLevel: 'silent', appType: 'custom',
  cacheDir: 'node_modules/.vite-chain-playtest-' + mode,
  server: { middlewareMode: true, watch: null, ws: false },
})

const alternativePaths = {
  easy: ['renkli cam şişe kapağı', 'renkli cam şişe kılıfı'],
  medium: ['ekran koruyucu cam şişe kapağı', 'ekran koruyucu cam şişe kılıfı'],
  hard: ['kurşun kalem ucu açık alan dersi', 'kurşun kalem ucu açık ara durak'],
}

test('Development playtest loads its own puzzles with early alternatives and isolated state', async t => {
  let pool
  try {
    pool = await data('stage39_6_experimental_puzzles')
  } catch (error) {
    if (error.code === 'ENOENT') return t.skip('Stage 39.6 yerel deney havuzu yok')
    throw error
  }

  const normal = await server('development')
  t.after(() => normal.close())
  const experimental = await server('playtest')
  t.after(() => experimental.close())
  const normalModule = name => normal.ssrLoadModule(chainPath(name))
  const testModule = name => experimental.ssrLoadModule(chainPath(name))
  const records = new Map()
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    get length() { return records.size },
    key: index => [...records.keys()][index] ?? null,
    getItem: key => records.get(key) ?? null,
    setItem: (key, value) => records.set(key, value),
    removeItem: key => records.delete(key),
  } })
  t.after(() => {
    if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage)
    else delete globalThis.localStorage
  })

  assert.equal((await normalModule('playtest')).isPlaytest, false)
  assert.equal((await testModule('playtest')).isPlaytest, true)
  const modulePath = '/src/games/chain/ChainGame.tsx'
  assert.match((await experimental.transformRequest(modulePath)).code, /stage39_6_experimental_puzzles/)
  assert.doesNotMatch((await normal.transformRequest(modulePath)).code, /stage39_6_experimental_puzzles/)
  const engine = await testModule('answerEngine')
  const standardEngine = await normalModule('answerEngine')
  const gameStorage = await testModule('gameStorage')
  const normalStorage = await normalModule('gameStorage')
  const originals = await data('puzzles_playable')
  const baselineGraph = (await data('stage39_3_experimental_graph')).trusted
  const baselinePool = (await data('stage39_3_experimental_puzzles')).filter(item => item.source === 'stage39_3_playtest')
  const cleanMetrics = await data('stage39_4_metrics')
  const review = await readFile(new URL('../data/processed/stage39_4_linguistic_review.csv', import.meta.url), 'utf8')
  const decisionRows = review.trim().split(/\r?\n/).slice(1).map(line => line.split(';'))
  const decisions = new Map(decisionRows.map(([first, second, decision]) => [first + ' ' + second, decision]))
  const baselineEdges = Object.entries(baselineGraph).flatMap(([first, targets]) => targets.map(second => [first, second]))
  assert.equal(baselineEdges.length, 1009)
  assert.equal(decisionRows.length, baselineEdges.length)
  assert.equal(decisions.size, baselineEdges.length)
  assert.equal(baselinePool.length, 390)
  assert.equal(baselinePool.filter(({ solution }) => solution.some((word, i) =>
    decisions.get(word + ' ' + solution[i + 1]) === 'karantina',
  )).length, cleanMetrics.affected_puzzles)
  for (const [first, second] of baselineEdges) {
    const decision = decisions.get(first + ' ' + second)
    assert.ok(decision === 'deneysel_kabul' || decision === 'karantina')
    assert.equal(engine.hasTrustedRelation(first, second), decision === 'deneysel_kabul')
    assert.equal(engine.hasCandidateRelation(first, second), false)
  }

  const cleanGraph = (await data('stage39_4_experimental_graph')).trusted
  const cleanPool = await data('stage39_4_experimental_puzzles')
  const metrics = await data('stage39_6_metrics')
  assert.deepEqual(pool.slice(0, cleanPool.length), cleanPool)
  assert.equal(new Set(pool.map(puzzle => puzzle.solution.join(' '))).size, pool.length)
  const staged = pool.slice(cleanPool.length)
  assert.equal(staged.length, Object.values(metrics.levels).reduce((sum, level) => sum + level.added, 0))
  assert.ok(staged.every(puzzle => puzzle.source === marker && puzzle.distribution === 'pending_review'))
  for (const [level, stats] of Object.entries(metrics.levels)) {
    assert.equal(pool.filter(puzzle => puzzle.difficulty === level).length, stats.total)
    assert.equal(staged.filter(puzzle => puzzle.difficulty === level).length, stats.added)
    assert.equal(stats.one_word_difference, stats.baseline_similar_pairs)
  }
  const editorial = await readFile(new URL('../data/processed/stage39_6_editorial_review.csv', import.meta.url), 'utf8')
  const newReviewed = new Set()
  for (const [first, second, , decision] of editorial.trim().split(/\r?\n/).slice(1).map(line => line.split(';'))) {
    assert.equal(engine.hasTrustedRelation(first, second), decision === 'deneysel_kabul')
    if (decision === 'deneysel_kabul') newReviewed.add(first + ' ' + second)
  }
  assert.equal(newReviewed.size, metrics.new_edges)
  assert.ok(staged.every(({ solution }) => solution.some((word, i) => newReviewed.has(word + ' ' + solution[i + 1]))))
  for (const [first, targets] of Object.entries(engine.getTrustedGraph())) {
    assert.ok(targets.every(second => cleanGraph[first]?.includes(second) || newReviewed.has(first + ' ' + second)))
  }
  assert.equal(engine.hasTrustedRelation('deri', 'kapak'), true)
  assert.equal(engine.hasTrustedRelation('yağmur', 'damlası'), true)
  assert.equal(engine.hasTrustedRelation('damlası', 'yağmur'), false)
  assert.ok(pool.every(puzzle => gameStorage.isPlayablePuzzle(puzzle)))
  assert.equal(Object.values(engine.getTrustedGraph()).flat().length, metrics.graph_edges)
  assert.equal(standardEngine.hasTrustedRelation('bahçesi', 'kapandı'), false)
  assert.equal(engine.hasTrustedRelation('kapağı', 'deri'), false)
  assert.equal(engine.hasCandidateRelation('kapağı', 'deri'), false)
  const bad = ['albüm', 'kapağı', 'deri', 'cüzdan']
  assert.equal(engine.isTrustedChain(bad, 4), false)
  assert.equal(engine.evaluateAnswer({
    answer: 'deri', activeRow: 2, currentSolution: bad,
    clues: engine.createClues(bad, 'easy'), fixedPrefix: 'd',
  }).status, 'unknown')
  assert.equal(engine.hasTrustedRelation('kutusu', 'kapağı'), false)
  assert.equal(standardEngine.hasTrustedRelation('kutusu', 'kapağı'), true)
  assert.equal(engine.isTrustedChain(['kişiye', 'özel', 'kalem', 'kutusu', 'kapağı'], 5, true), true)
  assert.equal(engine.hasTrustedRelation('ekran', 'kartı'), true)
  assert.equal(engine.hasTrustedRelation('kartı', 'ekran'), false)
  assert.equal(engine.hasTrustedRelation('karar', 'vermek'), true)
  assert.equal(engine.hasTrustedRelation('vermek', 'karar'), false)

  let deadEnds = 0
  for (const [difficulty, examples] of Object.entries(alternativePaths)) {
    const [base, alternate] = examples.map(chain => chain.split(' '))
    assert.ok(pool.some(puzzle => examples.includes(puzzle.solution.join(' '))))
    const index = alternate.findIndex((word, row) => word !== base[row])
    assert.ok(index > 0)
    if (difficulty === 'hard') assert.ok(index < base.length - 1)
    const clues = engine.createClues(base, difficulty)
    const result = engine.evaluateAnswer({
      answer: alternate[index], activeRow: index, currentSolution: base, clues,
      fixedPrefix: clues[index].firstLetter,
    })
    assert.equal(result.status, 'alternative')
    assert.deepEqual(result.solution, alternate)
    assert.ok(engine.isTrustedChain(result.solution, base.length))
    assert.ok(result.solution.every((word, row) => engine.matchesClue(word, clues[row])))
    for (let row = index + 1; row < result.solution.length; row++) {
      assert.equal(engine.evaluateAnswer({
        answer: result.solution[row], activeRow: row, currentSolution: result.solution, clues,
        fixedPrefix: clues[row].firstLetter,
      }).status, 'correct')
    }

    for (const { solution } of pool.filter(item => item.difficulty === difficulty)) {
      const rowClues = engine.createClues(solution, difficulty)
      for (let row = 1; row < solution.length - 1; row++) {
        for (const answer of engine.getTrustedGraph()[solution[row - 1]] ?? []) {
          if (solution.includes(answer) || !engine.matchesClue(answer, rowClues[row])) continue
          const result = engine.evaluateAnswer({
            answer, activeRow: row, currentSolution: solution, clues: rowClues,
            fixedPrefix: rowClues[row].firstLetter,
          })
          if (result.status !== 'dead_end') continue
          assert.equal(result.solution, null)
          deadEnds++
        }
      }
    }
  }
  assert.ok(deadEnds > 0)

  const newBase = 'kalbi kırık cam kapı kilidi açmak'.split(' ')
  const newAlternate = 'kalbi kırık cam kavanoz kapağı açmak'.split(' ')
  assert.ok(staged.some(puzzle => puzzle.solution.join(' ') === newBase.join(' ')))
  const newClues = engine.createClues(newBase, 'hard')
  assert.deepEqual(engine.evaluateAnswer({
    answer: newAlternate[3], activeRow: 3, currentSolution: newBase,
    clues: newClues, fixedPrefix: newClues[3].firstLetter,
  }), { status: 'alternative', solution: newAlternate })
  assert.ok(engine.isTrustedChain(newAlternate, 6))
  assert.ok(newAlternate.every((word, row) => engine.matchesClue(word, newClues[row])))


  const normalDaily = await normalModule('dailyChallenge')
  const testDaily = await testModule('dailyChallenge')
  for (let day = 9; day < 23; day++) {
    const date = `2026-12-${String(day).padStart(2, '0')}`
    assert.deepEqual(testDaily.getDailyPuzzle(originals, date), normalDaily.getDailyPuzzle(originals, date))
  }

  const fresh = pool.find(item => item.source === marker && item.difficulty === 'easy')
  const original = originals.find(item => item.difficulty === 'easy')
  const normalGame = normalStorage.createSavedGame({ puzzle: original, mode: 'classic', source: 'classic' })
  assert.ok(normalStorage.saveGame(normalGame))
  const normalFeedback = await normalModule('feedback')
  assert.ok(normalFeedback.saveFeedback(normalFeedback.togglePuzzleVote(normalFeedback.loadFeedback(), original, 'like')))
  records.set('obcdle_chain_save_v1', 'unchanged legacy')
  const snapshot = new Map(records)
  assert.equal(gameStorage.loadSavedGame('classic', 'easy'), null)
  assert.equal(gameStorage.migrateLegacySave(), false)

  const previousBadPuzzle = baselinePool.find(item => item.solution.join(' ') === bad.join(' '))
  assert.ok(previousBadPuzzle)
  const previousBadSave = gameStorage.createSavedGame({ puzzle: previousBadPuzzle, mode: 'classic', source: 'classic' })
  assert.ok(gameStorage.saveGame(previousBadSave))
  assert.equal(gameStorage.loadSavedGame('classic', 'easy'), null)

  const unchangedDaily = testDaily.getDailyPuzzle(originals, '2026-12-12')
  const dailySave = gameStorage.createSavedGame({ puzzle: unchangedDaily, mode: 'daily', source: 'daily' })
  assert.ok(gameStorage.saveGame(dailySave))
  assert.equal(gameStorage.loadSavedGame('daily', 'medium', '2026-12-12').puzzle.id, unchangedDaily.id)

  const game = gameStorage.createSavedGame({ puzzle: fresh, mode: 'classic', source: 'classic' })
  assert.ok(gameStorage.saveGame(game))
  assert.equal(gameStorage.loadSavedGame('classic', 'easy').puzzle.id, fresh.id)
  const stats = await testModule('statistics')
  assert.ok(stats.recordCompletedGame({ ...game, activeRow: game.currentSolution.length }))
  const feedback = await testModule('feedback')
  assert.deepEqual(feedback.loadFeedback().puzzleVotes, {})
  assert.ok(feedback.saveFeedback(feedback.togglePuzzleVote(feedback.loadFeedback(), fresh, 'dislike')))
  const reports = await testModule('answerReports')
  assert.equal(reports.submitAnswerReport({
    previousWord: fresh.solution[0], submittedWord: 'deneme', expectedWord: fresh.solution[1],
    puzzleId: fresh.id, difficulty: 'easy', mode: 'classic', solution: fresh.solution,
    activeRow: 1, reason: 'unknown',
  }), 'success')
  const session = await testModule('gameSession')
  session.saveGameMode('unlimited')
  const sync = await testModule('feedbackSync')
  sync.startFeedbackSync()
  sync.queueFeedback({ kind: 'puzzle', puzzle: fresh.id, vote: 'like' })
  await sync.retryFeedbackSync()
  assert.equal(sync.getFeedbackSyncStatus(), 'idle')
  assert.equal((await experimental.ssrLoadModule('/src/lib/supabase.ts')).getSupabaseClient instanceof Function, true)
  assert.equal(await (await experimental.ssrLoadModule('/src/lib/supabase.ts')).getSupabaseClient(), null)
  assert.deepEqual(new Map([...records].filter(([key]) => !key.startsWith('obcdle_playtest_v1:'))), snapshot)
  assert.ok(records.has('obcdle_playtest_v1:obcdle_chain_statistics_v1'))
  assert.ok(records.has('obcdle_playtest_v1:obcdle_chain_feedback_v1'))
  assert.ok(records.has('obcdle_playtest_v1:obcdle_chain_answer_reports_v1'))
  assert.equal(normalStorage.loadSavedGame('classic', 'easy').puzzle.id, original.id)
  t.diagnostic(`four complete alternatives, two early and ${deadEnds} rejected dead-end attempts`)
})

test('Both default and playtest-mode production bundles omit experimental data', async () => {
  for (const mode of ['production', 'playtest']) {
    const result = await build({ mode, logLevel: 'silent', build: { write: false } })
    const chunks = [result].flat().flatMap(item => item.output).filter(item => item.type === 'chunk')
    assert.ok(chunks.length)
    for (const chunk of chunks) {
      assert.doesNotMatch(chunk.code, /stage39_[346]_|obcdle_playtest_v1/)
      assert.ok(Object.keys(chunk.modules).every(id => !/stage39_[346]_/.test(id)))
    }
  }
})
