import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { after, beforeEach, test } from 'node:test'
import { createServer } from 'vite'

const vite = await createServer({
  configFile: false,
  appType: 'custom',
  cacheDir: 'node_modules/.vite-chain-regression-1',
  server: { middlewareMode: true, watch: null, ws: false },
})
after(() => vite.close())

const loadModule = name => vite.ssrLoadModule(`/src/games/chain/${name}.ts`)
const engine = await loadModule('answerEngine')
const daily = await loadModule('dailyChallenge')
const saves = await loadModule('gameStorage')
const sessions = await loadModule('gameSession')
const history = await loadModule('history')
const generator = await loadModule('puzzleGenerator')
const feedback = await loadModule('feedback')
const reports = await loadModule('answerReports')
const stats = await loadModule('statistics')
const results = await loadModule('gameResults')
const resultMessages = await loadModule('resultMessages')
const welcome = await vite.ssrLoadModule('/src/welcomeMessages.ts')

async function readData(name) {
  try {
    return JSON.parse(await readFile(new URL(`../data/processed/${name}.json`, import.meta.url), 'utf8'))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    return null
  }
}

const localPuzzles = await readData('puzzles_playable')
const localGraph = await readData('answer_graph')
const pool = (localPuzzles ?? []).filter(puzzle => puzzle.review_status === 'approved')
const candidates = localGraph?.candidates
const localData = localPuzzles && localGraph ? {} : { skip: 'Yerel araştırma verileri mevcut değil' }
const graph = engine.getTrustedGraph()
const lengths = { easy: 4, medium: 5, hard: 6 }
const calendarStart = '2026-12-09'
const calendarLength = 14
const values = new Map()
const storage = {
  getItem: key => values.get(key) ?? null,
  setItem: (key, value) => values.set(key, value),
  removeItem: key => values.delete(key),
}
Object.defineProperty(globalThis, 'localStorage', { value: storage })
beforeEach(() => values.clear())

function dateAfter(start, days) {
  return new Date(Date.parse(start) + days * 86_400_000).toISOString().slice(0, 10)
}

function dailySave(date) {
  const puzzle = daily.getDailyPuzzle(pool, date)
  return saves.createSavedGame({ puzzle, mode: 'daily', source: 'daily' })
}

function assertTrustedChain(words, length) {
  assert.equal(words.length, length)
  assert.equal(new Set(words).size, words.length)
  for (let index = 1; index < words.length; index++) {
    assert.ok(engine.hasTrustedRelation(words[index - 1], words[index]), words.join(' → '))
  }
}

function allPaths(length) {
  const chains = []
  function visit(path) {
    if (path.length === length) {
      chains.push(path)
      return
    }

    for (const word of graph[path.at(-1)] ?? []) {
      if (!path.includes(word)) visit([...path, word])
    }
  }

  for (const first of Object.keys(graph)) visit([first])
  return chains
}

function evaluate(puzzle, activeRow, answer) {
  const clues = engine.createClues(puzzle.solution, puzzle.difficulty)
  return engine.evaluateAnswer({
    answer,
    activeRow,
    currentSolution: puzzle.solution,
    clues,
    fixedPrefix: clues[activeRow].firstLetter,
  })
}

test('Daily calendar covers every entry and repeats with date-specific identities', localData, () => {
  const scheduled = []

  for (let offset = 0; offset < calendarLength; offset++) {
    const date = dateAfter(calendarStart, offset)
    const puzzle = daily.getDailyPuzzle(pool, date)
    assertTrustedChain(puzzle.solution, lengths.medium)
    assert.equal(puzzle.difficulty, 'medium')
    assert.equal(puzzle.mistake_limit, 6)
    assert.equal(daily.getDailyNumber(date), offset + 1)
    assert.equal(daily.getDailyPuzzleDate(puzzle), date)
    assert.ok(pool.some(base =>
      puzzle.id.endsWith(`:${base.id}`) &&
      base.difficulty === 'medium' && base.mistake_limit === 6 &&
      base.solution.join(' ') === puzzle.solution.join(' '),
    ))
    scheduled.push(puzzle.solution.join(' '))
  }

  assert.equal(new Set(scheduled).size, calendarLength)
  for (let offset = -31; offset < 366; offset++) {
    const date = dateAfter(calendarStart, offset)
    const puzzle = daily.getDailyPuzzle(pool, date)
    const index = (offset % calendarLength + calendarLength) % calendarLength
    assert.equal(puzzle.solution.join(' '), scheduled[index])
    assert.equal(daily.getDailyPuzzleDate(puzzle), date)
  }
})

test('A missing or invalid scheduled puzzle has a deterministic trusted replacement', localData, () => {
  const scheduled = daily.getDailyPuzzle(pool, calendarStart)
  const missing = pool.filter(puzzle => !scheduled.id.endsWith(`:${puzzle.id}`))
  const replacement = daily.getDailyPuzzle(missing, calendarStart)
  assertTrustedChain(replacement.solution, lengths.medium)
  assert.notDeepEqual(replacement.solution, scheduled.solution)
  assert.equal(replacement.mistake_limit, 6)
  assert.equal(daily.getDailyPuzzleDate(replacement), calendarStart)
  assert.deepEqual(daily.getDailyPuzzle([...missing].reverse(), calendarStart), replacement)
  const invalid = pool.map(puzzle => scheduled.id.endsWith(`:${puzzle.id}`)
    ? { ...puzzle, review_status: 'draft' }
    : puzzle)
  assert.deepEqual(daily.getDailyPuzzle(invalid, calendarStart), replacement)
})

test('Istanbul midnight works across ordinary days, month-end and year-end', () => {
  for (const [utcDay, next] of [
    ['2026-12-09', '2026-12-10'],
    ['2027-01-31', '2027-02-01'],
    ['2026-12-31', '2027-01-01'],
  ]) {
    const before = daily.getDailyDate(new Date(`${utcDay}T20:59:59.999Z`))
    const after = daily.getDailyDate(new Date(`${utcDay}T21:00:00.000Z`))
    assert.equal(before, utcDay)
    assert.equal(after, next)
    assert.equal(daily.getDailyNumber(after), daily.getDailyNumber(before) + 1)
  }
})

test('A legacy daily save migrates into its own date even with a current daily save', localData, () => {
  const currentDate = daily.getDailyDate()
  const earlierDate = dateAfter(currentDate, -1)
  const earlier = dailySave(earlierDate)
  const current = dailySave(currentDate)
  current.activeRow = current.currentSolution.length
  assert.equal(saves.saveGame(current), true)
  storage.setItem('obcdle_chain_save_v1', JSON.stringify(earlier))

  assert.equal(saves.migrateLegacySave(), true)
  assert.deepEqual(saves.loadSavedGame('daily', 'medium', earlierDate), earlier)
  assert.deepEqual(saves.loadSavedGame('daily', 'medium', currentDate), current)
  assert.equal(saves.clearSavedGame('daily', 'medium'), false)
  assert.deepEqual(saves.loadSavedGame('daily', 'medium', currentDate), current)
})

test('Malformed history and feedback entries do not prevent a game opening', localData, () => {
  const puzzle = pool.find(item => item.difficulty === 'easy')
  const currentHistory = history.selectNextPuzzle([puzzle], 'easy', history.loadHistory()).history
  const currentFeedback = feedback.togglePuzzleVote(feedback.loadFeedback(), puzzle, 'like')

  storage.setItem('obcdle_chain_history_v1', JSON.stringify({
    ...currentHistory,
    recent: [null, { id: 'bad', solution: null }, ...currentHistory.recent],
  }))
  storage.setItem('obcdle_chain_feedback_v1', JSON.stringify({
    ...currentFeedback,
    puzzleVotes: { ...currentFeedback.puzzleVotes, broken: null },
    relationVotes: { broken: { vote: 'like' } },
  }))

  assert.deepEqual(history.loadHistory(), currentHistory)
  assert.deepEqual(feedback.loadFeedback(), currentFeedback)
  for (const mode of ['classic', 'unlimited']) {
    assertTrustedChain(sessions.createGameSession({
      available: pool, difficulty: 'easy', mode, history: history.loadHistory(),
    }).puzzle.solution, lengths.easy)
  }
  storage.setItem('obcdle_chain_slot_v2_classic_easy', '{')
  assert.equal(saves.loadSavedGame('classic', 'easy'), null)
})

test('All approved puzzles use trusted edges and enforce their actual clues and normalization', localData, () => {
  assert.ok(pool.length > 0)
  assert.equal(engine.normalizeAnswer(' I\u0307ŞIK '), 'işık')
  assert.equal(engine.normalizeAnswer(' KIRLANGIÇ '), 'kırlangıç')
  for (const puzzle of pool) {
    assertTrustedChain(puzzle.solution, lengths[puzzle.difficulty])
    for (let row = 1; row < puzzle.solution.length; row++) {
      const word = puzzle.solution[row]
      assert.equal(evaluate(puzzle, row, word.toLocaleUpperCase('tr-TR')).status, 'correct')
      assert.equal(evaluate(puzzle, row, 'q').status, 'invalid')
      assert.equal(evaluate(puzzle, row, word.startsWith('a') ? 'b' : 'a').status, 'invalid_clue')
      const clue = engine.createClues(puzzle.solution, puzzle.difficulty)[row]
      assert.equal(clue.length, puzzle.difficulty === 'hard' ? null : word.length)
    }
  }
})

test('Trusted paths reveal whether the playable graph can actually accept alternatives', localData, t => {
  const totals = []
  let matches = 0
  for (const [difficulty, length] of Object.entries(lengths)) {
    const chains = allPaths(length)
    totals.push(`${difficulty}: ${chains.length}`)
    const byClues = new Map()
    for (const solution of chains) {
      const signature = JSON.stringify([solution[0], engine.createClues(solution, difficulty)])
      const original = byClues.get(signature)
      if (original) {
        const row = original.findIndex((word, index) => word !== solution[index])
        const evaluated = evaluate({ difficulty, solution: original }, row, solution[row])
        assert.equal(evaluated.status, 'alternative')
        assertTrustedChain(evaluated.solution, length)
        matches++
      } else {
        byClues.set(signature, solution)
      }
    }
  }
  if (!matches) t.skip(`No compatible alternate paths in current data (${totals.join(', ')})`)
})

test('Unknown, unverified and dead-end statuses use the actual answer graph', localData, () => {
  const found = new Set()
  const scenarios = Object.entries(lengths).flatMap(([difficulty, length]) =>
    allPaths(length).map(solution => ({ difficulty, solution })),
  )
  for (const puzzle of scenarios) {
    for (let row = 1; row < puzzle.solution.length; row++) {
      const previous = puzzle.solution[row - 1]
      const expected = puzzle.solution[row]
      const unknown = expected[0] + 'z'.repeat(expected.length - 1)
      for (const word of [...(graph[previous] ?? []), ...(candidates[previous] ?? []), unknown]) {
        found.add(evaluate(puzzle, row, word).status)
      }
    }
  }
  for (const status of ['unknown', 'unverified', 'dead_end']) assert.ok(found.has(status), status)
})

test('A dense branch with no solution respects the continuation search budget', () => {
  const words = Array.from({ length: 30 }, (_, index) => `a${index}`)
  const dense = Object.fromEntries(words.map(word => [word, words.filter(next => next !== word)]))
  dense.start = words
  const clues = [{ firstLetter: 's', length: null }, ...Array.from({ length: 4 }, () => ({
    firstLetter: 'a', length: null,
  })), { firstLetter: 'z', length: null }]
  assert.deepEqual(engine.findContinuation(['start'], clues, dense), { path: null, limitReached: true })
})

test('Classic rotation, dynamic history, dislikes and exhausted fallback work for every difficulty', localData, () => {
  for (const [difficulty, length] of Object.entries(lengths)) {
    const chosen = new Set()
    const available = pool.filter(puzzle => puzzle.difficulty === difficulty)
    let progress = history.loadHistory()
    for (let index = 0; index < available.length; index++) {
      const next = sessions.createGameSession({ available: pool, difficulty, mode: 'classic', history: progress })
      assert.ok(!chosen.has(next.puzzle.id))
      chosen.add(next.puzzle.id)
      progress = next.history
    }
    const acrossCycle = sessions.createGameSession({ available: pool, difficulty, mode: 'classic', history: progress })
    assert.notEqual(acrossCycle.puzzle.id, progress.recent[0].id)

    const excluded = pool.map(puzzle => puzzle.solution)
    const generated = generator.generateDynamicPuzzle({ difficulty, excludedSolutions: excluded })
    assert.ok(generated)
    assertTrustedChain(generated.solution, length)
    const revised = generator.generateDynamicPuzzle({
      difficulty, excludedSolutions: excluded, previousSolutions: [generated.solution],
    })
    assert.ok(revised)
    assert.notDeepEqual(revised.solution, generated.solution)

    let votes = feedback.togglePuzzleVote(feedback.loadFeedback(), generated, 'dislike')
    votes = feedback.toggleRelationVote(votes, generated.solution[0], generated.solution[1], 'dislike')
    assert.equal(feedback.saveFeedback(votes), true)
    const preferred = generator.generateDynamicPuzzle({ difficulty, excludedSolutions: excluded })
    assert.ok(preferred)
    assert.notDeepEqual(preferred.solution, generated.solution)
    assert.ok(!preferred.solution.slice(0, -1).some((word, index) =>
      word === generated.solution[0] && preferred.solution[index + 1] === generated.solution[1],
    ))
    storage.removeItem('obcdle_chain_feedback_v1')

    const exhausted = {
      ...history.loadHistory(),
      recent: allPaths(length).map((solution, index) => ({
        id: `used-${index}`, difficulty, solution, playedAt: new Date(0).toISOString(),
      })),
    }
    const fallback = sessions.createGameSession({ available: pool, difficulty, mode: 'unlimited', history: exhausted })
    assert.equal(fallback.source, 'fallback')
    assert.ok(available.some(puzzle => puzzle.id === fallback.puzzle.id))
  }
})

test('Six independent slots, result deduplication and spoiler-free output', localData, () => {
  for (const mode of ['classic', 'unlimited']) {
    for (const difficulty of Object.keys(lengths)) {
      const session = sessions.createGameSession({ available: pool, difficulty, mode, history: history.loadHistory() })
      const game = saves.createSavedGame(session)
      game.guess = 'a'
      assert.equal(saves.saveGame(game), true)
      assert.deepEqual(saves.loadSavedGame(mode, difficulty), game)
    }
  }
  assert.equal(saves.getSavedGames().length, 6)
  const game = saves.loadSavedGame('classic', 'easy')
  game.guess = ''
  game.activeRow = game.currentSolution.length
  game.mistakes = 2
  assert.equal(stats.recordCompletedGame(game), true)
  assert.equal(stats.recordCompletedGame(game), true)
  assert.equal(stats.getStatistics().played, 1)
  const metrics = results.getResultMetrics(game)
  assert.equal(metrics.solvedWords, 3)
  assert.equal(metrics.remainingLives, game.puzzle.mistake_limit - 2)
  const output = results.formatResultShare({ ...metrics, mode: 'classic', difficulty: 'easy', dailyNumber: null })
  assert.match(output, /3\/3 kelime/)
  assert.ok(!output.includes(game.puzzle.id))
  assert.deepEqual(output.split('\n'), [
    'obcdle. | Kelime Zinciri', 'Klasik · Kolay', '🟪🟪🟪',
    `♥ ${metrics.remainingLives}/${game.puzzle.mistake_limit} can`, '3/3 kelime',
  ])
})

test('Votes and reports are reversible or deduplicated according to their existing rules', localData, () => {
  const puzzle = pool[0]
  const [first, second] = puzzle.solution
  const relation = feedback.relationKey(first, second)
  let data = feedback.togglePuzzleVote(feedback.loadFeedback(), puzzle, 'like')
  data = feedback.togglePuzzleVote(data, puzzle, 'dislike')
  assert.equal(data.puzzleVotes[puzzle.id].vote, 'dislike')
  data = feedback.togglePuzzleVote(data, puzzle, 'dislike')
  assert.deepEqual(data.puzzleVotes, {})
  data = feedback.toggleRelationVote(data, first, second, 'like')
  data = feedback.toggleRelationVote(data, first, second, 'dislike')
  assert.equal(data.relationVotes[relation].vote, 'dislike')
  data = feedback.toggleRelationVote(data, first, second, 'dislike')
  assert.deepEqual(data.relationVotes, {})

  const report = {
    previousWord: first, submittedWord: second, expectedWord: second,
    puzzleId: puzzle.id, difficulty: puzzle.difficulty, mode: 'classic',
    solution: puzzle.solution, activeRow: 1, reason: 'unknown',
  }
  assert.equal(reports.submitAnswerReport(report), 'success')
  assert.equal(reports.submitAnswerReport({ ...report, previousWord: first.toLocaleUpperCase('tr-TR') }), 'duplicate')
  assert.equal(reports.submitAnswerReport({ ...report, previousWord: second, submittedWord: first }), 'success')
  assert.equal(reports.loadAnswerReports().length, 2)
})

test('Welcome and result pools are distinct and the welcome selection uses a 10% threshold', () => {
  assert.equal(new Set(welcome.welcomeMessages).size, 120)
  assert.equal(welcome.selectWelcomeMessage(null, () => 0.0999).kind, 'easter-egg')
  assert.equal(welcome.selectWelcomeMessage(null, () => 0.1).kind, 'standard')
  const previous = welcome.welcomeMessages[0]
  const draws = [0.5, 0]
  assert.notEqual(welcome.selectWelcomeMessage(previous, () => draws.shift()).text, previous)
  for (const won of [true, false]) {
    assert.equal(new Set(Array.from({ length: 500 }, (_, i) => resultMessages.getResultMessage(`game-${i}`, won))).size, 20)
  }
})

test('Alternative acceptance and search_limit status work with a test-only graph', async () => {
  const denseWords = [...'bcçdefgğhıijklmnoöprsştuüvyz'].flatMap(letter => [`a${letter}`, `a${letter}a`])
  const dense = Object.fromEntries(denseWords.map(word => [word, denseWords.filter(other => other !== word)]))
  const trusted = {
    ...dense,
    ilk: denseWords,
    bölüm: ['kapısı', 'kutusu'],
    kutusu: ['anahtarı'],
    anahtarı: ['ucu'],
    ucu: ['uzun'],
    uzun: ['yol'],
  }
  const fixtureVite = await createServer({
    configFile: false,
    appType: 'custom',
    cacheDir: 'node_modules/.vite-chain-regression-2',
    server: { middlewareMode: true, watch: null, ws: false },
    plugins: [{
      name: 'regression-answer-graph',
      enforce: 'pre',
      transform(code, id) {
        if (!id.endsWith('/answerEngine.ts')) return
        const graph = JSON.stringify(JSON.stringify({ version: 1, trusted, candidates: {} }))
        return code.replace(/const graphFiles = import\.meta\.glob<string>\([\s\S]*?^\)/m,
          () => `const graphFiles = { fixture: ${graph} }`)
      },
    }],
  })

  try {
    const fixtureEngine = await fixtureVite.ssrLoadModule('/src/games/chain/answerEngine.ts')
    const solution = ['bölüm', 'kapısı', 'anahtarı', 'ucu', 'uzun', 'yol']
    const alternative = fixtureEngine.evaluateAnswer({
      answer: 'kutusu', activeRow: 1, currentSolution: solution,
      clues: fixtureEngine.createClues(solution, 'hard'), fixedPrefix: 'k',
    })
    assert.deepEqual(alternative, {
      status: 'alternative', solution: ['bölüm', 'kutusu', ...solution.slice(2)],
    })

    const impossible = ['ilk', 'ab', 'ac', 'aç', 'ad', 'zaman']
    assert.equal(fixtureEngine.evaluateAnswer({
      answer: 'ae', activeRow: 1, currentSolution: impossible,
      clues: fixtureEngine.createClues(impossible, 'hard'), fixedPrefix: 'a',
    }).status, 'search_limit')
  } finally {
    await fixtureVite.close()
  }
})

test('Feedback and answer report JSON exports preserve records', localData, async t => {
  const blobs = []
  const downloads = []
  t.mock.method(URL, 'createObjectURL', blob => {
    blobs.push(blob)
    return 'blob:regression-test'
  })
  t.mock.method(URL, 'revokeObjectURL', () => {})
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      body: { appendChild() {} },
      createElement() {
        return { click() { downloads.push(this.download) }, remove() {} }
      },
    },
  })
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { setTimeout(callback) { callback() } },
  })

  try {
    const puzzle = pool[0]
    const [first, second] = puzzle.solution
    const votes = feedback.togglePuzzleVote(feedback.loadFeedback(), puzzle, 'like')
    feedback.exportFeedback(votes)
    assert.equal(reports.submitAnswerReport({
      previousWord: first, submittedWord: second, expectedWord: second,
      puzzleId: puzzle.id, difficulty: puzzle.difficulty, mode: 'classic',
      solution: puzzle.solution, activeRow: 1, reason: 'unknown',
    }), 'success')
    reports.exportAnswerReports()

    assert.deepEqual(downloads, ['obcdle-feedback.json', 'obcdle-answer-reports.json'])
    assert.equal(JSON.parse(await blobs[0].text()).puzzleVotes[0].vote, 'like')
    assert.equal(JSON.parse(await blobs[1].text()).reports[0].reason, 'unknown')
  } finally {
    delete globalThis.document
    delete globalThis.window
  }
})

test('Missing graph and malformed puzzle data leave the game screen usable', async () => {
  const fixtureVite = await createServer({
    appType: 'custom',
    cacheDir: 'node_modules/.vite-chain-regression-3',
    server: { middlewareMode: true, watch: null, ws: false },
    plugins: [{
      name: 'regression-missing-data',
      enforce: 'pre',
      load(id) {
        if (id.endsWith('/answer_graph.json?raw')) return 'export default ""'
        if (id.endsWith('/puzzles_playable.json?raw')) return 'export default "{"'
      },
    }],
  })

  try {
    const { createElement } = await import('react')
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { default: ChainGame } = await fixtureVite.ssrLoadModule('/src/games/chain/ChainGame.tsx')
    const output = renderToStaticMarkup(createElement(ChainGame, {
      openDaily: true, externalDialogOpen: false, onOpenStatistics() {}, onModeChange() {},
    }))
    assert.match(output, /Oynanabilir bulmaca bulunamadı/)
  } finally {
    await fixtureVite.close()
  }
})

test('Dynamic scoring rewards likes and a changed vote excludes the same edge', localData, () => {
  const paths = allPaths(4)
  const preferred = paths[0]
  const alternative = paths.find(path => !path.slice(0, -1).some((word, index) =>
    word === preferred[0] && path[index + 1] === preferred[1],
  ))
  assert.ok(alternative)
  const options = {
    difficulty: 'easy',
    excludedSolutions: paths.filter(path => path !== preferred && path !== alternative),
  }
  const [first, second] = preferred
  const liked = feedback.toggleRelationVote(feedback.loadFeedback(), first, second, 'like')
  assert.equal(feedback.saveFeedback(liked), true)
  assert.deepEqual(generator.generateDynamicPuzzle(options).solution, preferred)
  assert.equal(feedback.saveFeedback(feedback.toggleRelationVote(liked, first, second, 'dislike')), true)
  assert.deepEqual(generator.generateDynamicPuzzle(options).solution, alternative)
})
