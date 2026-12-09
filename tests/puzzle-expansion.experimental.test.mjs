import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { createServer } from 'vite'

const readData = name => readFile(
  new URL(`../data/processed/stage39_2_${name}.json`, import.meta.url), 'utf8',
).then(JSON.parse)

test('Stage 39.2 uses real experimental relations with the unchanged answer engine', async t => {
  let graph, puzzles
  try {
    [graph, puzzles] = await Promise.all([readData('experimental_graph'), readData('experimental_puzzles')])
  } catch (error) {
    if (error.code === 'ENOENT') return t.skip('Stage 39.2 yerel deney dosyaları yok')
    throw error
  }
  assert.equal(graph.scope, 'stage39.2-experimental-only')
  const storage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => null } })
  t.after(() => {
    if (storage) Object.defineProperty(globalThis, 'localStorage', storage)
    else delete globalThis.localStorage
  })
  const vite = await createServer({
    configFile: false,
    appType: 'custom',
    server: { middlewareMode: true, watch: null, ws: false },
    plugins: [{
      name: 'stage39-2-experimental-graph',
      enforce: 'pre',
      load(id) {
        if (id.endsWith('/answer_graph.json?raw')) {
          return `export default ${JSON.stringify(JSON.stringify(graph))}`
        }
      },
    }],
  })
  t.after(() => vite.close())
  const engine = await vite.ssrLoadModule('/src/games/chain/answerEngine.ts')
  const generator = await vite.ssrLoadModule('/src/games/chain/puzzleGenerator.ts')
  const lengths = { easy: 4, medium: 5, hard: 6 }
  let tested = 0
  let deadEnds = 0

  for (const [difficulty, length] of Object.entries(lengths)) {
    const level = puzzles.filter(puzzle => puzzle.difficulty === difficulty)
    assert.ok(level.some(puzzle => puzzle.class === 'A'))
    assert.ok(level.some(puzzle => puzzle.class === 'B'))
    for (const { solution, accepted_paths: alternatives } of level) {
      assert.ok(engine.isTrustedChain(solution, length))
      if (!alternatives) continue
      const clues = engine.createClues(solution, difficulty)
      for (const alternative of alternatives) {
        const index = alternative.findIndex((word, row) => word !== solution[row])
        if (index < 0) continue
        const result = engine.evaluateAnswer({
          answer: alternative[index], activeRow: index, currentSolution: solution,
          clues, fixedPrefix: clues[index].firstLetter,
        })
        assert.equal(result.status, 'alternative')
        assert.ok(engine.isTrustedChain(result.solution, length))
        assert.deepEqual(result.solution.slice(0, index + 1), alternative.slice(0, index + 1))
        assert.ok(result.solution.every((word, row) => engine.matchesClue(word, clues[row])))
        for (let row = index + 1; row < length; row++) {
          assert.equal(engine.evaluateAnswer({
            answer: result.solution[row], activeRow: row,
            currentSolution: result.solution, clues, fixedPrefix: clues[row].firstLetter,
          }).status, 'correct')
        }
        tested++
      }
    }

    const generated = []
    for (let run = 0; run < 12; run++) {
      const puzzle = generator.generateDynamicPuzzle({
        difficulty, previousSolutions: generated, excludedSolutions: [],
      })
      assert.ok(puzzle && engine.isTrustedChain(puzzle.solution, length))
      assert.ok(!generated.some(chain => chain.join(' ') === puzzle.solution.join(' ')))
      generated.push(puzzle.solution)
    }

    for (const { solution } of level) {
      const clues = engine.createClues(solution, difficulty)
      for (let row = 1; row < length - 1; row++) {
        for (const neighbor of graph.trusted[solution[row - 1]] ?? []) {
          if (solution.includes(neighbor) || !engine.matchesClue(neighbor, clues[row])) continue
          const result = engine.evaluateAnswer({
            answer: neighbor, activeRow: row, currentSolution: solution, clues,
            fixedPrefix: clues[row].firstLetter,
          })
          if (result.status === 'dead_end') {
            assert.equal(result.solution, null)
            assert.equal(engine.findContinuation([...solution.slice(0, row), neighbor], clues).path, null)
            deadEnds++
          }
        }
      }
    }
  }
  assert.ok(tested >= 3)
  assert.ok(deadEnds > 0)
  t.diagnostic(`${tested} compatible alternatives, ${deadEnds} dead-end attempts, 36 dynamic puzzles`)
})
