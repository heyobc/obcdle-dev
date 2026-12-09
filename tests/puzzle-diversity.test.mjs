import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { createServer } from 'vite'

async function readData(name) {
  return JSON.parse(await readFile(new URL(`../data/processed/${name}.json`, import.meta.url), 'utf8'))
}

test('Compare playtest selection policies over 100 consecutive sessions per level and mode', async t => {
  let pool, graph
  try {
    pool = await readData('stage39_6_experimental_puzzles')
    graph = (await readData('stage39_6_experimental_graph')).trusted
  } catch (error) {
    if (error.code === 'ENOENT') return t.skip('Yerel Stage 39.6 verisi yok')
    throw error
  }
  const makeServer = async before => {
    const server = await createServer({
      appType: 'custom', mode: 'playtest', logLevel: 'silent',
      cacheDir: `node_modules/.vite-diversity-${before ? 'before' : 'after'}`,
      server: { middlewareMode: true, watch: null, ws: false },
      plugins: [{
        name: 'compare-diversity-policy',
        enforce: 'pre',
        transform(source, id) {
          if (before && /\/(history|puzzleGenerator)\.ts$/.test(id)) {
            return source.replace('const useDiversity = isPlaytest', 'const useDiversity = false')
          }
        },
      }],
    })
    t.after(() => server.close())
    return server
  }
  const [before, after] = await Promise.all([makeServer(true), makeServer(false)])
  const path = name => `/src/games/chain/${name}.ts`
  const tools = await after.ssrLoadModule(path('puzzleDiversity'))
  const originalRandom = Math.random
  const storage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => null } })
  t.after(() => {
    Math.random = originalRandom
    if (storage) Object.defineProperty(globalThis, 'localStorage', storage)
    else delete globalThis.localStorage
  })
  assert.equal(tools.generalVerbCount(['karar', 'vermek']), 0)
  assert.equal(tools.generalVerbCount(['kulak', 'vermek']), 0)
  assert.equal(tools.generalVerbCount(['ele', 'almak']), 0)
  assert.equal(tools.generalVerbCount(['kutuyu', 'açmak']), 1)
  assert.ok(tools.puzzleOverlap(
    ['kalbi', 'kırık', 'cam', 'kapı', 'zili', 'çalmak'],
    ['kalbi', 'kırık', 'cam', 'kapı', 'kilidi', 'açmak'],
  ).family)
  assert.ok(tools.puzzleOverlap(
    ['kalbi', 'kırık', 'cam', 'kapı', 'zili', 'çalmak'],
    ['cam', 'kapı', 'zili', 'çalmak'],
  ).family)

  const hardPool = pool.filter(puzzle => puzzle.difficulty === 'hard')
  const last = hardPool.find(puzzle => puzzle.solution.join(' ') === 'kalbi kırık cam kapı zili çalmak')
  const relative = hardPool.find(puzzle => puzzle.solution.join(' ') === 'kalbi kırık cam kapı kilidi açmak')
  const other = hardPool.find(puzzle => !tools.puzzleOverlap(puzzle.solution, last.solution).family)
  assert.ok(last && relative && other)
  const smallPool = [last, relative, other]
  const smallHistory = {
    version: 1, recent: [last],
    usedIds: { easy: [], medium: [], hard: [last.id, other.id] },
  }
  const oldHistory = await before.ssrLoadModule(path('history'))
  const newHistory = await after.ssrLoadModule(path('history'))
  assert.equal(oldHistory.selectNextPuzzle(smallPool, 'hard', smallHistory).puzzle.id, relative.id)
  const spaced = newHistory.selectNextPuzzle(smallPool, 'hard', smallHistory)
  assert.equal(spaced.puzzle.id, other.id)
  assert.deepEqual(spaced.history.usedIds.hard, smallHistory.usedIds.hard)
  assert.equal(newHistory.selectNextPuzzle(smallPool, 'hard', spaced.history).puzzle.id, relative.id)

  const genericOnly = hardPool.find(puzzle => tools.generalVerbCount(puzzle.solution))
  assert.equal(newHistory.selectNextPuzzle([genericOnly], 'hard', smallHistory).puzzle.id, genericOnly.id)

  const nodes = new Set(Object.entries(graph).flatMap(([first, targets]) => [first, ...targets]))
  const starts = Object.keys(graph)
  const incoming = new Set(Object.values(graph).flat())
  const edges = Object.values(graph).reduce((total, neighbors) => total + neighbors.length, 0)
  t.diagnostic(JSON.stringify({ edges, nodes: nodes.size, sinks: nodes.size - starts.length,
    bridges: starts.filter(word => incoming.has(word)).length,
    meanOut: +(edges / nodes.size).toFixed(2),
    largestOut: Math.max(...Object.values(graph).map(neighbors => neighbors.length)) }))

  function census(length, difficulty) {
    const groups = new Map()
    const startCounts = new Map()
    let visits = 0
    let complete = 0
    let generic = 0
    function walk(chain) {
      visits++
      if (chain.length === length) {
        complete++
        if (tools.generalVerbCount(chain)) generic++
        startCounts.set(chain[0], (startCounts.get(chain[0]) ?? 0) + 1)
        const key = JSON.stringify([chain[0], ...chain.slice(1).map(word =>
          difficulty === 'hard' ? [word[0]] : [word[0], word.length],
        )])
        groups.set(key, (groups.get(key) ?? 0) + 1)
        return
      }
      for (const word of graph[chain.at(-1)] ?? []) if (!chain.includes(word)) walk([...chain, word])
    }
    for (const first of starts) walk([first])
    return {
      visits, complete, generic, playableStarts: startCounts.size,
      pathsAbovePerStartCap: [...startCounts.values()].reduce((sum, n) => sum + Math.max(0, n - 25), 0),
      clueGroups: groups.size, multiGroups: [...groups.values()].filter(n => n > 1).length,
    }
  }

  async function simulate(server, difficulty, mode) {
    const { createGameSession } = await server.ssrLoadModule(path('gameSession'))
    const { loadHistory } = await server.ssrLoadModule(path('history'))
    let seed = 3967
    Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32)
    let history = loadHistory()
    const chains = []
    const seen = new Set()
    const shorter = new Set(pool.filter(puzzle => puzzle.solution.length < pool.find(item => item.difficulty === difficulty).solution.length).map(item => JSON.stringify(item.solution)))
    const counts = { embeddedEasier: 0, repeats: 0, adjacentExact: 0, adjacentFamily: 0, familyWithin4: 0,
      adjacentStart: 0, sharedEdgeRatio: 0, generalVerbPuzzles: 0, generalVerbUses: 0, fallback: 0 }
    for (let index = 0; index < 100; index++) {
      const session = createGameSession({ available: pool, difficulty, mode, history })
      history = session.history
      const chain = session.puzzle.solution
      assert.equal(new Set(chain).size, chain.length)
      assert.ok(chain.slice(1).every((word, i) => graph[chain[i]]?.includes(word)))
      const key = JSON.stringify(chain)
      if (seen.has(key)) counts.repeats++
      seen.add(key)
      if (tools.shorterChainPenalty(chain, shorter)) counts.embeddedEasier++
      const generic = tools.generalVerbCount(chain)
      counts.generalVerbUses += generic
      if (generic) counts.generalVerbPuzzles++
      if (session.source === 'fallback') counts.fallback++
      const recent = chains.slice(-4).map(other => tools.puzzleOverlap(chain, other))
      const last = recent.at(-1)
      if (recent.some(item => item.family)) counts.familyWithin4++
      if (last) {
        if (last.exact) counts.adjacentExact++
        if (last.family) counts.adjacentFamily++
        if (last.sameStart) counts.adjacentStart++
        counts.sharedEdgeRatio += last.sharedEdges / (chain.length - 1)
      }
      chains.push(chain)
    }
    counts.sharedEdgeRatio = +(counts.sharedEdgeRatio * 100 / 99).toFixed(2)
    return { unique: seen.size, ...counts }
  }

  for (const [difficulty, length] of [['easy', 4], ['medium', 5], ['hard', 6]]) {
    const stats = census(length, difficulty)
    const lengthClueGroups = difficulty === 'hard' ? census(length, 'medium').clueGroups : stats.clueGroups
    t.diagnostic(JSON.stringify({ difficulty, ...stats, lengthClueGroups }))
    for (const mode of ['classic', 'unlimited']) {
      const baseline = await simulate(before, difficulty, mode)
      const updated = await simulate(after, difficulty, mode)
      assert.equal(updated.adjacentExact, 0)
      assert.ok(updated.familyWithin4 <= baseline.familyWithin4)
      assert.ok(updated.unique >= baseline.unique)
      if (mode === 'unlimited') {
        assert.ok(updated.generalVerbPuzzles <= baseline.generalVerbPuzzles)
        assert.ok(updated.embeddedEasier <= baseline.embeddedEasier)
      }
      t.diagnostic(JSON.stringify({ difficulty, mode, baseline, updated }))
    }
  }
})
