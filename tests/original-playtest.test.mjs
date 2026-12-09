import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { build, createServer } from 'vite'

const base = new URL('../data/processed/', import.meta.url)
const read = name => readFile(new URL('obcdle_original_' + name, base), 'utf8')
const readCandidate = (version, name) => readFile(new URL(`original-2026-12-09-${version}/${name}`, base), 'utf8')
const chainPath = name => '/src/games/chain/' + name + '.ts'

test('Original plays from its own reviewed graph, calendar and storage namespace', async t => {
  let graph, puzzles, provenance, quarantine
  try {
    graph = JSON.parse(await read('answer_graph.json'))
    puzzles = JSON.parse(await read('puzzles.json'))
    provenance = await read('provenance.csv')
    quarantine = await read('quarantine_provenance.csv')
  } catch (error) {
    if (error.code === 'ENOENT') return t.skip('OBCDLE Original yerel dosyaları gerekli')
    throw error
  }
  let reviewed
  for (const version of ['rc3', 'rc2']) {
    try {
      await readCandidate(version, 'snapshot.json')
      reviewed = version
      break
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
  }
  if (reviewed) {
    graph = JSON.parse(await readCandidate(reviewed, 'answer_graph.json'))
    puzzles = JSON.parse(await readCandidate(reviewed, 'puzzles.json'))
    quarantine = await readCandidate(reviewed, 'quarantine_provenance.csv')
  }
  const vite = await createServer({
    mode: 'original', logLevel: 'silent', appType: 'custom', cacheDir: 'node_modules/.vite-original',
    server: { middlewareMode: true, watch: null, ws: false },
  })
  t.after(() => vite.close())
  const storage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const saved = new Map([['obcdle_chain_mode_v1', 'daily'], ['obcdle_playtest_v1:obcdle_chain_mode_v1', 'unlimited']])
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value),
  } })
  t.after(() => {
    if (storage) Object.defineProperty(globalThis, 'localStorage', storage)
    else delete globalThis.localStorage
  })
  const load = name => vite.ssrLoadModule(chainPath(name))
  for (const module of ['answerEngine.ts', 'ChainGame.tsx']) {
    const { code } = await vite.transformRequest('/src/games/chain/' + module)
    if (reviewed) assert.ok(code.includes(`original-2026-12-09-${reviewed}/`))
    else assert.match(code, /obcdle_original_/)
    assert.doesNotMatch(code, /processed\/(?:answer_graph|puzzles_playable|stage39_[^/]+)\.json/)
  }
  const engine = await load('answerEngine')
  assert.deepEqual(engine.getTrustedGraph(), graph.trusted)
  assert.equal(graph.scope, 'obcdle_original')
  assert.deepEqual(graph.candidates, {})
  const rows = provenance.trim().split(/\r?\n/).slice(1)
  const recorded = new Set(rows.map(line => line.split(';').slice(1, 3).join(' ')))
  assert.equal(recorded.size, rows.length)
  assert.ok(rows.every(line => line.endsWith(';bekliyor;pending_review')))
  const pairs = Object.entries(graph.trusted).flatMap(([first, targets]) => targets.map(second => first + ' ' + second))
  const held = new Set(quarantine.trim().split(/\r?\n/).slice(1)
    .map(line => line.split(';').slice(1, 3).join(' ')))
  assert.ok(held.has('arabası sürmek') && held.has('baş çekmek'))
  const playable = new Set(pairs)
  assert.deepEqual(playable, new Set([...recorded].filter(pair => !held.has(pair))))
  assert.ok([...held].every(pair => !playable.has(pair)))
  if (reviewed) {
    const isRc3 = reviewed === 'rc3'
    assert.equal(held.size, isRc3 ? 54 : 44)
    const review = await readCandidate(isRc3 ? 'rc3' : 'rc1', 'baglanti_onayi.csv')
    const approvals = review.trim().split(/\r?\n/).slice(1).map(line => line.split(';'))
    const approved = approvals.filter(row => row[7] === 'approved')
    assert.equal(approved.length, isRc3 ? 265 : 75)
    assert.equal(approvals.filter(row => row[7] === 'pending_review').length, isRc3 ? 895 : 1095)
    const rejected = approvals.filter(row => row[7] === 'rejected').map(row => row.slice(1, 3))
    assert.equal(rejected.length, isRc3 ? 12 : 2)
    if (isRc3) {
      const batch = await readCandidate('rc3', 'sonraki_inceleme.csv')
      const pairsInBatch = batch.trim().split(/\r?\n/).slice(1).map(line => line.split(';').slice(1, 3).join(' '))
      const pending = new Set(approvals.filter(row => row[7] === 'pending_review').map(row => row.slice(1, 3).join(' ')))
      assert.equal(pairsInBatch.length, 200)
      assert.equal(new Set(pairsInBatch).size, 200)
      assert.ok(pairsInBatch.every(pair => pending.has(pair)))
      const prior = JSON.parse(await readCandidate('rc2', 'puzzles.json'))
      const order = items => items.filter(item => item.daily_order)
        .sort((a, b) => a.daily_order - b.daily_order).map(item => item.id)
      assert.deepEqual(order(puzzles), order(prior))
    }
    assert.ok(approved.every(row => playable.has(row.slice(1, 3).join(' '))))
    for (const [first, disallowed] of rejected) {
      assert.ok(held.has(first + ' ' + disallowed))
      for (const dailyMode of [false, true]) {
        for (const expected of [disallowed, disallowed + 'a']) {
          const currentSolution = [first, expected]
          const result = engine.evaluateAnswer({
            answer: disallowed, activeRow: 1, currentSolution,
            clues: engine.createClues(currentSolution, 'hard'), fixedPrefix: disallowed[0], daily: dailyMode,
          })
          assert.equal(result.status, 'unknown')
        }
      }
    }
  }
  assert.ok(recorded.has('başı çekmek') && recorded.has('rekoru kırmak'))
  const gameStorage = await load('gameStorage')
  const solutionKey = chain => JSON.stringify(chain)
  assert.equal(new Set(puzzles.map(puzzle => solutionKey(puzzle.solution))).size, puzzles.length)
  assert.ok(puzzles.every(item => item.review_status === 'original_local' && gameStorage.isPlayablePuzzle(item)))
  const sessions = await load('gameSession')
  assert.equal(sessions.loadGameMode(), 'classic')
  sessions.saveGameMode('unlimited')
  assert.equal(saved.get('obcdle_original_v1:obcdle_chain_mode_v1'), 'unlimited')
  assert.equal(saved.get('obcdle_chain_mode_v1'), 'daily')
  assert.equal(saved.get('obcdle_playtest_v1:obcdle_chain_mode_v1'), 'unlimited')
  const backend = await vite.ssrLoadModule('/src/lib/supabase.ts')
  assert.equal(backend.supabaseProject, null)

  const daily = await load('dailyChallenge')
  const calendar = puzzles.filter(p => p.daily_order).sort((a, b) => a.daily_order - b.daily_order)
  const { generalVerbCount, puzzleOverlap } = await load('puzzleDiversity')
  assert.equal(calendar.length, reviewed ? 19 : 21)
  for (const [index, first] of calendar.entries()) {
    assert.equal(first.daily_order, index + 1)
    for (const second of calendar.slice(index + 1)) {
      const overlap = puzzleOverlap(first.solution, second.solution)
      assert.ok(!overlap.sameStart && overlap.longest < 3)
      assert.ok(first.solution.filter((word, row) => word !== second.solution[row]).length > 1)
    }
  }
  const dates = calendar.map((_, i) => new Date(Date.UTC(2026, 11, 9 + i)).toISOString().slice(0, 10))
  for (let i = 0; i < dates.length; i++) {
    const puzzle = daily.getDailyPuzzle(puzzles, dates[i])
    assert.deepEqual(puzzle.solution, calendar[i].solution)
    assert.equal(puzzle.mistake_limit, 6)
    assert.ok(engine.isTrustedChain(puzzle.solution, 5, true))
  }
  assert.equal(new Set(calendar.map(p => p.id)).size, calendar.length)
  assert.equal(daily.getDailyDate(new Date('2026-12-29T20:59:59Z')), '2026-12-29')
  assert.equal(daily.getDailyDate(new Date('2026-12-29T21:00:00Z')), '2026-12-30')
  const firstDay = daily.getDailyPuzzle(puzzles, dates[0])
  const cycleDate = new Date(Date.UTC(2026, 11, 9 + calendar.length)).toISOString().slice(0, 10)
  const nextCycle = daily.getDailyPuzzle(puzzles, cycleDate)
  assert.deepEqual(nextCycle.solution, firstDay.solution)
  assert.notEqual(nextCycle.id, firstDay.id)
  const completed = {
    version: 1, mode: 'daily', source: 'daily', puzzle: firstDay,
    currentSolution: firstDay.solution, activeRow: 5, mistakes: 0,
    hintsUsed: 0, hintLetters: 0, alternativeAnswers: 0, guess: '',
    message: '', messageType: 'normal', startedAt: Date.UTC(2026, 11, 9),
  }
  assert.ok(gameStorage.saveGame(completed))
  assert.equal(gameStorage.loadSavedGame('daily', 'medium', cycleDate), null)
  assert.deepEqual(gameStorage.loadSavedGame('daily', 'medium', dates[0]), completed)


  const acceptedAnswers = new Map()
  function alternatives(puzzle) {
    const key = solutionKey(puzzle.solution)
    if (acceptedAnswers.has(key)) return acceptedAnswers.get(key)
    const answers = new Set()
    const clues = engine.createClues(puzzle.solution, puzzle.difficulty)
    for (let row = 1; row < clues.length; row++) {
      for (const answer of graph.trusted[puzzle.solution[row - 1]] ?? []) {
        if (answer === puzzle.solution[row]) continue
        const outcome = engine.evaluateAnswer({
          answer, activeRow: row, clues, currentSolution: puzzle.solution, fixedPrefix: clues[row].firstLetter,
        })
        if (outcome.status !== 'alternative') continue
        assert.ok(engine.isTrustedChain(outcome.solution, clues.length))
        assert.ok(outcome.solution.every((word, index) => engine.matchesClue(word, clues[index])))
        answers.add(JSON.stringify([puzzle.solution[row - 1], answer]))
      }
    }
    acceptedAnswers.set(key, answers)
    return answers
  }

  for (const puzzle of puzzles.filter(p => p.solution_count > 1)) {
    assert.ok(alternatives(puzzle).size > 0)
  }
  assert.ok([...acceptedAnswers.values()].some(answers => answers.size > 0))

  const historyModule = await load('history')
  const realRandom = Math.random
  try {
    for (const difficulty of ['easy', 'medium', 'hard']) {
      for (const mode of ['classic', 'unlimited']) {
        let seed = 405
        Math.random = () => {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
          return seed / 2 ** 32
        }
        let history = historyModule.loadHistory()
        const unique = new Set()
        const starts = new Set()
        const alternateEdges = new Set()
        let nearFamily = 0
        let genericUses = 0
        let alternatePicks = 0
        let dynamic = 0
        for (let i = 0; i < 100; i++) {
          const session = sessions.createGameSession({ available: puzzles, mode, difficulty, history })
          const { solution } = session.puzzle
          assert.ok(gameStorage.isPlayablePuzzle(session.puzzle))
          assert.ok(engine.isTrustedChain(solution, { easy: 4, medium: 5, hard: 6 }[difficulty]))
          if (history.recent.slice(0, 4).some(entry => puzzleOverlap(entry.solution, solution).family)) nearFamily++
          history = session.history
          unique.add(solutionKey(solution))
          starts.add(solution[0])
          genericUses += generalVerbCount(solution)
          const answers = alternatives(session.puzzle)
          if (answers.size) alternatePicks++
          for (const answer of answers) alternateEdges.add(answer)
          if (session.source === 'dynamic') dynamic++
        }
        assert.ok(unique.size > 1)
        if (mode === 'unlimited') assert.ok(dynamic > 0)
        t.diagnostic(JSON.stringify({
          difficulty, mode, picks: 100, unique: unique.size, exactRepeats: 100 - unique.size,
          nearFamily, starts: starts.size, genericUses, alternatePicks, alternateEdges: alternateEdges.size, dynamic,
        }))
      }
    }
  } finally {
    Math.random = realRandom
  }
})

test('Original local data stays outside default and Original-mode builds', async () => {
  for (const mode of ['production', 'original']) {
    const result = await build({ mode, logLevel: 'silent', build: { write: false } })
    const chunks = [result].flat().flatMap(item => item.output).filter(item => item.type === 'chunk')
    assert.ok(chunks.length)
    assert.ok(chunks.every(chunk => !/obcdle_original_(answer_graph|puzzles|v1)/.test(chunk.code)))
    assert.ok(chunks.every(chunk => Object.keys(chunk.modules).every(name => !name.includes('/obcdle_original_') && !/\/original-2026-12-09-rc[23]\//.test(name))))
  }
})
