import { existsSync } from 'node:fs'
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { build, createServer } from 'vite'

const vite = await createServer({
  configFile: false, appType: 'custom', server: { middlewareMode: true, watch: null, ws: false },
})
after(() => vite.close())
const { evaluateLetters, getBoards, getKeyStates, getOutcome, GUESS_LIMITS, isTurkishWord, normalizeWord, selectTargets, submitGuess } =
  await vite.ssrLoadModule('/src/games/octordle/engine.ts')
const { dailyTargets, istanbulDate, rememberTargets, targetsFor } =
  await vite.ssrLoadModule('/src/games/octordle/modes.ts')
const { answerWords, guessWords } = await vite.ssrLoadModule('/src/games/octordle/words.ts')

test('Letter evaluation distinguishes exact, absent and displaced letters', () => {
  assert.deepEqual(evaluateLetters('DENİZ', 'deniz'), Array(5).fill('correct'))
  assert.deepEqual(evaluateLetters('bulut', 'armış'), Array(5).fill('absent'))
  assert.deepEqual(evaluateLetters('alkış', 'akşıl'), ['correct', 'present', 'present', 'correct', 'present'])
})

test('Exact positions reserve letters before any displaced matches', () => {
  assert.deepEqual(evaluateLetters('kacak', 'kazak'), ['correct', 'correct', 'absent', 'correct', 'correct'])
  assert.deepEqual(evaluateLetters('akkak', 'kazak'), ['present', 'present', 'absent', 'correct', 'correct'])
})

test('Turkish casing preserves dotted and dotless I and normalizes NFC', () => {
  assert.equal(normalizeWord(' İIıiÇĞÖŞÜ '), 'iııiçğöşü')
  assert.equal(normalizeWord('I\u0307S\u0327IK'), 'işık')
  assert.deepEqual(evaluateLetters('C\u0327I\u0307C\u0327EK', 'çiçek'), Array(5).fill('correct'))
})

test('Editorial vocabulary contains 100–150 distinct valid words and selects eight different targets', () => {
  assert.ok(guessWords.size >= 100 && guessWords.size <= 150)
  assert.equal(new Set(answerWords).size, answerWords.length)
  assert.ok([...guessWords].every(isTurkishWord))
  assert.ok(answerWords.every(word => guessWords.has(word)))
  const targets = selectTargets(answerWords, () => 0.5)
  assert.equal(new Set(targets).size, 8)
  assert.ok(targets.every(word => answerWords.includes(word)))
})

test('Invalid and duplicate guesses leave the game unchanged', () => {
  const game = { targets: answerWords.slice(0, 8), guesses: ['biber'] }
  for (const [input, status] of [['su', 'length'], ['aaaaa', 'unknown'], ['BİBER', 'duplicate']]) {
    const result = submitGuess(game, input, guessWords)
    assert.equal(result.status, status)
    assert.equal(result.game, game)
  }
})

test('One guess updates every unsolved board and freezes solved boards', () => {
  const initial = { targets: answerWords.slice(0, 8), guesses: [] }
  const first = submitGuess(initial, 'armut', guessWords).game
  const firstBoards = getBoards(first)
  assert.ok(firstBoards.every(board => board.rows[0].word === 'armut'))
  assert.equal(firstBoards.filter(board => board.solved).length, 1)
  const next = getBoards(submitGuess(first, 'biber', guessWords).game)
  assert.deepEqual(next[0], firstBoards[0])
  assert.ok(next.slice(1).every(board => board.rows[1].word === 'biber'))
})

test('Difficulty controls the guess limit and solving all eight wins', () => {
  const initial = { targets: answerWords.slice(0, 8), guesses: [] }
  assert.deepEqual(GUESS_LIMITS, { easy: 15, medium: 13, hard: 11 })
  for (const [difficulty, limit] of Object.entries(GUESS_LIMITS)) {
    const missed = answerWords.slice(8, 8 + limit)
    const almost = missed.slice(0, -1).reduce((game, word) => submitGuess(game, word, guessWords, difficulty).game, initial)
    assert.equal(getOutcome(almost, difficulty), 'playing')
    const lost = submitGuess(almost, missed.at(-1), guessWords, difficulty).game
    assert.equal(lost.guesses.length, limit)
    assert.equal(getOutcome(lost, difficulty), 'lost')
    assert.equal(submitGuess(lost, 'armut', guessWords, difficulty).status, 'finished')
  }
  const won = initial.targets.reduce((game, word) => submitGuess(game, word, guessWords).game, initial)
  assert.equal(getOutcome(won), 'won')
})

test('Classic uses fixed sets while Unlimited avoids the recently played words', () => {
  let recent = { classic: [], unlimited: [] }
  const classic = { mode: 'classic', difficulty: 'easy' }
  assert.deepEqual(targetsFor(classic, recent, () => 0), targetsFor(classic, recent, () => 0))
  for (const slot of [classic, { mode: 'unlimited', difficulty: 'hard' }]) {
    for (let index = 0; index < 10; index++) {
      const targets = targetsFor(slot, recent, () => 0)
      assert.equal(new Set(targets).size, 8)
      assert.ok(targets.every(word => answerWords.includes(word)))
      const seen = recent[slot.mode].flat()
      assert.ok(targets.every(word => !seen.includes(word)))
      recent = rememberTargets(recent, slot, targets)
    }
  }
})

test('Daily targets use the same order and change at Istanbul midnight', () => {
  const before = istanbulDate(new Date('2026-12-09T20:59:59Z'))
  const afterMidnight = istanbulDate(new Date('2026-12-09T21:00:00Z'))
  assert.equal(before, '2026-12-09')
  assert.equal(afterMidnight, '2026-12-10')
  assert.equal(new Set(dailyTargets(before)).size, 8)
  assert.deepEqual(dailyTargets(before), dailyTargets(before))
  assert.notDeepEqual(dailyTargets(before), dailyTargets(afterMidnight))
  assert.deepEqual(targetsFor({ mode: 'daily', date: before }, { classic: [], unlimited: [] }, () => 0.9), dailyTargets(before))
})

test('Slots isolate progress, preserve legacy Classic records and protect completed Daily records', async t => {
  const data = new Map([['obcdle_chain_mode_v1', 'daily']])
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  } })
  t.after(() => {
    if (prior) Object.defineProperty(globalThis, 'localStorage', prior)
    else delete globalThis.localStorage
  })
  const { loadDifficulty, loadMode, loadRecent, loadRound, restartRound, savePreferences, saveRound, slotKey } =
    await vite.ssrLoadModule('/src/games/octordle/storage.ts')
  const history = loadRecent()
  const game = { targets: answerWords.slice(0, 8), guesses: ['armut'] }
  const expected = { game, draft: 'ar' }
  data.set('obcdle_octordle_v1', JSON.stringify({ ...game, draft: 'ar' }))
  data.set('obcdle_octordle_v1:easy', JSON.stringify({ ...game, draft: 'bi' }))
  assert.equal(loadMode(), 'classic')
  assert.equal(loadDifficulty(), 'medium')
  assert.deepEqual(loadRound({ mode: 'classic', difficulty: 'medium' }, history), expected)

  for (const mode of ['classic', 'unlimited']) {
    for (const difficulty of ['easy', 'medium', 'hard']) {
      const slot = { mode, difficulty }
      if (mode === 'classic' && difficulty === 'easy') assert.equal(loadRound(slot, history).draft, 'bi')
      const draft = mode === 'classic' ? 'ka' : 'ki'
      saveRound(slot, { game, draft })
      assert.deepEqual(loadRound(slot, history), { game, draft })
      assert.ok(restartRound(slot, history))
    }
  }
  assert.equal(new Set(['classic', 'unlimited'].flatMap(mode => ['easy', 'medium', 'hard'].map(
    difficulty => slotKey({ mode, difficulty }),
  ))).size, 6)
  assert.equal(loadRound({ mode: 'classic', difficulty: 'easy' }, history).draft, 'ka')
  savePreferences('unlimited', 'hard', history)
  assert.equal(loadMode(), 'unlimited')
  assert.equal(loadDifficulty(), 'hard')

  const daily = { mode: 'daily', date: '2026-12-09' }
  const playing = loadRound(daily, history)
  saveRound(daily, { ...playing, draft: 'el' })
  assert.equal(loadRound(daily, history).draft, 'el')
  const complete = { game: { ...playing.game, guesses: playing.game.targets }, draft: '' }
  assert.equal(getOutcome(complete.game), 'won')
  saveRound(daily, complete)
  assert.equal(restartRound(daily, history), null)
  saveRound(daily, playing)
  assert.deepEqual(loadRound(daily, history), complete)
  assert.equal(loadRound({ ...daily, date: '2026-12-10' }, history).game.guesses.length, 0)
  assert.equal(data.get('obcdle_chain_mode_v1'), 'daily')
})

test('Virtual keyboard states are per board and preserve the best known match', () => {
  const [first, second] = getBoards({ targets: ['biber', 'armut'], guesses: ['biber', 'bulut'] })
  assert.equal(first.solvedAt, 0)
  assert.equal(getKeyStates(first.rows).get('b'), 'correct')
  assert.equal(getKeyStates(second.rows).get('b'), 'absent')
  assert.equal(getKeyStates(second.rows).get('r'), 'present')
})

test('Completed results retain duration, word-order markers and spoiler-free sharing', async () => {
  const { formatShare, getResult, nextIstanbulDay, resultMessage } = await vite.ssrLoadModule('/src/games/octordle/results.ts')
  const targets = answerWords.slice(0, 8)
  const guesses = [...targets].reverse()
  const slot = { mode: 'classic', difficulty: 'hard' }
  assert.equal(getResult(slot, { game: { targets, guesses: [] }, draft: '' }), null)
  const round = { game: { targets, guesses }, draft: '', id: 'round-1', startedAt: 1000, finishedAt: 8000 }
  const result = getResult(slot, round)
  assert.equal(result.durationMs, 7000)
  assert.deepEqual(result.solvedAt, [8, 7, 6, 5, 4, 3, 2, 1])
  assert.equal(resultMessage(result), resultMessage(getResult(slot, round)))
  const share = formatShare(result)
  assert.match(share, /🟩08 🟩07 🟩06 🟩05/)
  assert.match(share, /8\/8 kelime · 8\/11 tahmin/)
  assert.ok(targets.every(word => !share.toLocaleLowerCase('tr-TR').includes(word)))
  const daily = { ...result, mode: 'daily', difficulty: 'medium', date: '2026-12-10', solvedAt: [null, 3, null, null, null, null, null, null] }
  assert.match(formatShare(daily), /⬜·· 🟩03/)
  assert.doesNotMatch(formatShare(daily), /Günlük #/)
  assert.match(formatShare(daily, '2026-12-09'), /Günlük #2/)
  assert.equal(nextIstanbulDay(Date.parse('2026-12-09T20:59:59Z')), Date.parse('2026-12-09T21:00:00Z'))
})

test('Statistics deduplicate results, filter and count date-based daily streaks', async t => {
  const data = new Map()
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    get length() { return data.size },
    key: index => [...data.keys()][index] ?? null,
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  } })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else delete globalThis.localStorage
  })
  const { getResult } = await vite.ssrLoadModule('/src/games/octordle/results.ts')
  const { loadResults, recordResult, summarizeResults } = await vite.ssrLoadModule('/src/games/octordle/statistics.ts')
  const { saveRound } = await vite.ssrLoadModule('/src/games/octordle/storage.ts')
  const targets = answerWords.slice(0, 8)
  const slot = { mode: 'unlimited', difficulty: 'hard' }
  const round = { game: { targets, guesses: targets }, draft: '', id: 'win-1', startedAt: 1000, finishedAt: 8000 }
  const won = getResult(slot, round)
  const lost = getResult({ mode: 'classic', difficulty: 'easy' }, {
    game: { targets, guesses: answerWords.slice(8, 23) }, draft: '', id: 'loss-1', finishedAt: 9000,
  })
  recordResult(won)
  recordResult(won)
  saveRound(slot, round)
  recordResult(lost)
  const records = loadResults()
  assert.equal(records.length, 2)
  const total = summarizeResults(records)
  assert.deepEqual([total.played, total.wins, total.losses, total.winRate, total.longest, total.current], [2, 1, 1, 50, 1, 0])
  assert.equal(total.averageSolved, 4)
  assert.equal(total.averageWinGuesses, 8)
  const filtered = summarizeResults(records, 'unlimited', 'hard')
  assert.equal(filtered.played, 1)
  assert.equal(filtered.distribution.length, 11)
  assert.equal(filtered.distribution[7], 1)
  assert.equal(summarizeResults(records, 'classic', 'easy').distribution.length, 15)
  const daily = ['2026-12-01', '2026-12-02', '2026-12-04', '2026-12-05'].map((date, index) => ({
    ...won, mode: 'daily', difficulty: 'medium', date, won: index !== 3,
  }))
  const recent = summarizeResults(daily, 'daily', 'all', '2026-12-05')
  assert.deepEqual(recent.attendance, { current: 2, longest: 2 })
  assert.deepEqual(recent.dailyWins, { current: 0, longest: 2 })
  assert.equal(summarizeResults(daily, 'daily', 'all', '2026-12-07').attendance.current, 0)
})

test('Octordle routes and development vocabulary stay outside production', async () => {
  const previous = process.env.NODE_ENV
  process.env.NODE_ENV = 'production'
  try {
    const pages = existsSync(new URL('../release/pages/src/games/chain/dailyChallenge.ts', import.meta.url))
    for (const mode of pages ? ['production', 'pages'] : ['production']) {
      const result = await build({ mode, logLevel: 'silent', build: { write: false } })
      for (const chunk of [result].flat().flatMap(item => item.output).filter(item => item.type === 'chunk')) {
        assert.ok(Object.keys(chunk.modules).every(name => !name.includes('/games/octordle/')))
        assert.ok(!/#\/octordle|obcdle_octordle_v1/.test(chunk.code))
      }
    }
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV
    else process.env.NODE_ENV = previous
  }
})
