import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createServer } from 'vite'

async function fixture(t, configured = true, captchaConfigured = true) {
  const local = new Map()
  const calls = []
  const completions = new Map()
  let hasSession = false
  let signIns = 0
  let challenges = 0
  let captchaOutcome = 'callback'
  let signInError = false
  let openDialogs = 0
  const captchaTokens = []
  const element = () => ({
    append() {},
    setAttribute() {},
    addEventListener() {},
    remove() {},
    showModal() { openDialogs++ },
    close() { openDialogs-- },
  })
  globalThis.document = { createElement: element, body: element(), documentElement: { dataset: {} } }
  globalThis.window = {
    setTimeout, clearTimeout,
    turnstile: {
      render(_container, options) {
        challenges++
        assert.equal(options.retry, 'never')
        assert.equal(options['refresh-expired'], 'never')
        queueMicrotask(() => options[captchaOutcome](`fixture-${challenges}`))
        return 'widget'
      },
      remove() {},
    },
  }
  t.after(() => {
    delete globalThis.window
    delete globalThis.document
  })
  let failure = false
  const browser = { onLine: true }
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: browser })
  globalThis.localStorage = {
    get length() { return local.size },
    key: index => [...local.keys()][index] ?? null,
    getItem: key => local.get(key) ?? null,
    setItem: (key, value) => local.set(key, value),
    removeItem: key => local.delete(key),
  }
  const session = {}
  globalThis.feedbackTestClient = {
    auth: {
      async getSession() { return { data: { session: hasSession ? session : null }, error: null } },
      async signInAnonymously({ options: { captchaToken } }) {
        signIns++
        captchaTokens.push(captchaToken)
        if (signInError) return { data: { session: null }, error: { code: 'captcha_failed' } }
        hasSession = true
        return { data: { session }, error: null }
      },
    },
    async rpc(name, args) {
      assert.equal(name, 'submit_obcdle_feedback')
      calls.push(args)
      if (failure) return { data: null, error: { code: '503' } }
      completions.set([args.p_kind, args.p_target, args.p_second].join(':'), args)
      return { data: true, error: null }
    },
  }
  const vite = await createServer({
    configFile: false,
    define: {
      'import.meta.env.VITE_TURNSTILE_SITE_KEY': JSON.stringify(captchaConfigured ? 'fixture_site_key_123' : ''),
    },
    appType: 'custom',
    cacheDir: 'node_modules/.vite-feedback-sync',
    server: { middlewareMode: true, watch: null, ws: false },
    plugins: [{
      name: 'feedback-transport-fixture',
      enforce: 'pre',
      load(id) {
        if (!id.endsWith('/src/lib/supabase.ts')) return
        return [
          `export const supabaseProject = ${JSON.stringify(configured ? 'https://example.invalid' : null)}`,
          'export const getSupabaseClient = () => globalThis.feedbackTestClient',
        ].join('\n')
      },
    }],
  })
  t.after(() => vite.close())
  const sync = await vite.ssrLoadModule('/src/games/chain/feedbackSync.ts')
  return {
    sync, local, calls, completions, browser, get signIns() { return signIns },
    fail: value => { failure = value },
    captchaTokens, get challenges() { return challenges }, get openDialogs() { return openDialogs },
    challenge: value => { captchaOutcome = value },
    rejectToken: value => { signInError = value },
    existingSession: () => { hasSession = true },
  }
}

test('Local-only mode leaves feedback local and does not authenticate', async t => {
  const f = await fixture(t, false)
  f.local.set('obcdle_chain_feedback_v1', 'existing data')
  f.sync.queueFeedback({ kind: 'puzzle', puzzle: 'local', vote: 'like' })
  await f.sync.retryFeedbackSync()
  assert.deepEqual([...f.local], [['obcdle_chain_feedback_v1', 'existing data']])
  assert.equal(f.signIns, 0)
  assert.equal(f.calls.length, 0)
})

test('New puzzle votes send an opaque identifier, then change and undo', async t => {
  const f = await fixture(t)
  assert.equal(f.signIns, 0)
  for (const vote of ['like', 'dislike', null]) {
    f.sync.queueFeedback({ kind: 'puzzle', puzzle: 'dynamic:easy:private words', vote })
    await f.sync.retryFeedbackSync()
  }
  assert.equal(f.signIns, 1)
  assert.deepEqual(f.captchaTokens, ['fixture-1'])
  assert.equal(f.challenges, 1)
  assert.equal(f.openDialogs, 0)
  assert.ok(f.calls.every(call => /^[a-f0-9]{64}$/.test(call.p_target)))
  assert.equal(new Set(f.calls.map(call => call.p_target)).size, 1)
  assert.deepEqual(f.calls.map(call => call.p_vote), ['like', 'dislike', null])
  assert.equal(f.completions.size, 1)
  assert.equal(f.local.size, 0)
})

test('Offline edits coalesce and a failed send remains retryable', async t => {
  const f = await fixture(t)
  f.browser.onLine = false
  for (const vote of ['like', 'dislike', null]) {
    f.sync.queueFeedback({ kind: 'relation', first: 'IŞIK', second: 'HIZI', vote })
  }
  await f.sync.retryFeedbackSync()
  assert.equal(f.signIns, 0)
  assert.equal(f.sync.getFeedbackSyncStatus(), 'failed')
  f.browser.onLine = true
  f.fail(true)
  await f.sync.retryFeedbackSync()
  assert.ok(f.local.size > 0)
  assert.equal(f.sync.getFeedbackSyncStatus(), 'failed')
  f.fail(false)
  await f.sync.retryFeedbackSync()
  assert.equal(f.calls.length, 2)
  assert.deepEqual(f.calls[0], f.calls[1])
  assert.equal(f.calls[1].p_target, 'ışık')
  assert.equal(f.calls[1].p_second, 'hızı')
  assert.equal(f.calls[1].p_vote, null)
  assert.equal(f.sync.getFeedbackSyncStatus(), 'sent')
  assert.equal(f.local.size, 0)
})

test('Answer report excludes the expected answer and complete solution', async t => {
  const f = await fixture(t)
  f.sync.queueAnswerReport({
    previousWord: 'ara', submittedWord: 'yol', expectedWord: 'hidden answer',
    puzzleId: 'dynamic:private chain', reason: 'unverified', solution: ['hidden chain'],
    activeRow: 1, difficulty: 'easy', mode: 'classic',
  })
  await f.sync.retryFeedbackSync()
  assert.equal(f.calls.length, 1)
  assert.deepEqual(Object.keys(f.calls[0]).sort(), [
    'p_kind', 'p_puzzle', 'p_reason', 'p_revision', 'p_second', 'p_target', 'p_vote',
  ])
  assert.match(f.calls[0].p_puzzle, /^[a-f0-9]{64}$/)
  assert.equal(f.calls[0].p_reason, 'unverified')
})

test('Rejected and expired CAPTCHA leave local data pending until a manual retry', async t => {
  const f = await fixture(t)
  f.local.set('obcdle_chain_feedback_v1', 'local copy')
  f.challenge('error-callback')
  f.sync.queueFeedback({ kind: 'puzzle', puzzle: 'one', vote: 'like' })
  await f.sync.retryFeedbackSync()
  await f.sync.retryFeedbackSync()
  assert.equal(f.challenges, 1)
  assert.equal(f.signIns, 0)
  assert.equal(f.openDialogs, 0)
  assert.equal(f.sync.getFeedbackSyncStatus(), 'failed')

  f.challenge('expired-callback')
  await f.sync.retryFeedbackSync(true)
  assert.equal(f.challenges, 2)
  assert.equal(f.signIns, 0)
  assert.equal(f.local.size, 2)

  f.challenge('callback')
  f.rejectToken(true)
  await f.sync.retryFeedbackSync(true)
  await f.sync.retryFeedbackSync()
  assert.equal(f.challenges, 3)
  assert.equal(f.signIns, 1)
  assert.equal(f.calls.length, 0)

  f.rejectToken(false)
  await f.sync.retryFeedbackSync(true)
  assert.deepEqual(f.captchaTokens, ['fixture-3', 'fixture-4'])
  assert.equal(f.calls.length, 1)
  assert.equal(f.openDialogs, 0)
  assert.deepEqual([...f.local], [['obcdle_chain_feedback_v1', 'local copy']])
})

test('Missing CAPTCHA configuration blocks auth and RPC even with a cached session', async t => {
  const f = await fixture(t, true, false)
  f.existingSession()
  f.sync.queueFeedback({ kind: 'puzzle', puzzle: 'one', vote: 'like' })
  await f.sync.retryFeedbackSync(true)
  assert.equal(f.challenges, 0)
  assert.equal(f.signIns, 0)
  assert.equal(f.calls.length, 0)
  assert.equal(f.local.size, 1)
})
