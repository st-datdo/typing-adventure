import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyChildProgress } from '@typing-adventure/game-engine'
import type { GameResult } from '@typing-adventure/game-engine'

interface Reply {
  status: number
  body: unknown
}

const PROFILE = 'GET /api/users/me'
const STATS = 'GET /api/sessions/stats'
const HISTORY = 'GET /api/sessions?page=1&limit=100'
const CHECK = 'POST /api/achievements/check'
const LIST = 'GET /api/achievements'
const ALL = [PROFILE, STATS, HISTORY, CHECK, LIST].sort()

const okReply = (data: unknown): Reply => ({ status: 200, body: { success: true, data } })
const failReply: Reply = { status: 500, body: { success: false, error: 'boom' } }

const profileOf = (name: string) => okReply({ name, avatar: '🦊', settings: {} })
const statsOf = (totalGames: number) =>
  okReply({
    bestWpm: { easy: 10, medium: 0, hard: 0 },
    bestAccuracy: { easy: 80, medium: 0, hard: 0 },
    bestScore: { easy: 50, medium: 0, hard: 0 },
    totalGames,
    totalWords: totalGames * 10,
    dayStreak: 1,
    maxDayStreak: 1,
    lastPlayDate: null,
  })
const sessionOf = (wpm: number) => ({
  createdAt: '2026-01-01T00:00:00.000Z',
  gameMode: 'classic',
  level: 'easy',
  wpm,
  cps: 1,
  accuracy: 80,
  timeSeconds: 30,
  wordCount: 10,
  score: 50,
  stars: 2,
  maxCombo: 3,
})
const listOf = (id: string) =>
  okReply([{ id, icon: '', nameKey: '', descKey: '', unlocked: true, unlockedAt: null }])

const RESULT: GameResult = {
  wpm: 42,
  cps: 3.5,
  accuracy: 97,
  timeSeconds: 21.5,
  wordCount: 7,
  score: 900,
  stars: 3,
  maxCombo: 12,
  mistakeMap: {},
}

let calls: string[]
let replies: Record<string, Reply | Promise<Reply>>
let loads: typeof import('../login-loads')
let game: typeof import('../record-finished-game')
let cache: typeof import('../child-sync-cache')
let records: typeof import('@/stores/records-store')
let settings: typeof import('@/stores/settings-store')
let clear: typeof import('@/stores/clear-user-stores')

function deferred() {
  let resolve!: (reply: Reply) => void
  const promise = new Promise<Reply>((r) => {
    resolve = r
  })
  return { promise, resolve }
}

function serve(name: string, games: number) {
  replies = {
    [PROFILE]: profileOf(name),
    [STATS]: statsOf(games),
    [HISTORY]: okReply([sessionOf(games)]),
    [CHECK]: okReply({ newUnlocks: [] }),
    [LIST]: listOf(`${name}_ach`),
  }
}

const runAll = (userId: string) =>
  Promise.all([
    loads.profileLoad.run(userId),
    loads.recordsLoad.run(userId),
    loads.achievementsLoad.run(userId),
  ])

const recordsState = () => records.useRecordsStore.getState()

const seen = () => ({
  name: settings.useSettingsStore.getState().playerName,
  games: recordsState().records.totalGames,
  history: recordsState().history.map((h) => h.wpm),
  achievements: recordsState().unlockedAchievements,
})

beforeEach(async () => {
  vi.resetModules()
  const mem = new Map<string, string>()
  const localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
    clear: () => mem.clear(),
    key: () => null,
    length: 0,
  }
  vi.stubGlobal('localStorage', localStorage)
  vi.stubGlobal('window', { localStorage })
  calls = []
  serve('An', 1)
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${url}`
    calls.push(key)
    const reply = await replies[key]
    if (!reply) throw new Error(`unexpected request ${key}`)
    return new Response(JSON.stringify(reply.body), { status: reply.status })
  })
  loads = await import('../login-loads')
  game = await import('../record-finished-game')
  cache = await import('../child-sync-cache')
  records = await import('@/stores/records-store')
  settings = await import('@/stores/settings-store')
  clear = await import('@/stores/clear-user-stores')
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('login loads', () => {
  it('AC-01 AC-02 loads everything once for the same user', async () => {
    await runAll('u1')
    expect([...calls].sort()).toEqual(ALL)

    await runAll('u1')

    expect(calls).toHaveLength(ALL.length)
    expect(seen()).toEqual({ name: 'An', games: 1, history: [1], achievements: ['An_ach'] })
  })

  it.each([
    ['after the stores were cleared', true, 'u2'],
    ['after the user changed directly', false, 'u2'],
    ['for the same user logging in again', true, 'u1'],
  ])('AC-03 loads everything again %s', async (_name, clears, nextUser) => {
    await runAll('u1')
    if (clears) clear.clearUserLocalStores()
    calls = []
    serve('Binh', 2)

    await runAll(nextUser)

    expect([...calls].sort()).toEqual(ALL)
    expect(seen()).toEqual({ name: 'Binh', games: 2, history: [2], achievements: ['Binh_ach'] })
  })

  it.each([
    ['after the stores were cleared', true],
    ['after the user changed directly', false],
  ])('AC-03 ignores late answers for the old user %s', async (_name, clears) => {
    const late = { profile: deferred(), stats: deferred(), history: deferred(), list: deferred() }
    replies = {
      ...replies,
      [PROFILE]: late.profile.promise,
      [STATS]: late.stats.promise,
      [HISTORY]: late.history.promise,
      [LIST]: late.list.promise,
    }
    const old = runAll('u1')
    await vi.waitFor(() => expect([...calls].sort()).toEqual(ALL))
    if (clears) clear.clearUserLocalStores()
    serve('Binh', 2)
    await runAll('u2')

    late.profile.resolve(profileOf('An'))
    late.stats.resolve(statsOf(1))
    late.history.resolve(okReply([sessionOf(1)]))
    late.list.resolve(listOf('An_ach'))
    await old

    expect(seen()).toEqual({ name: 'Binh', games: 2, history: [2], achievements: ['Binh_ach'] })
  })

  it('AC-03 clearing the stores forgets the synced child progress', () => {
    const progress = emptyChildProgress()
    cache.rememberChildSync('u1', progress)
    expect(cache.syncedChildProgress('u1')).toBe(progress)
    expect(cache.syncedChildProgress('u2')).toBeNull()

    clear.clearUserLocalStores()

    expect(cache.syncedChildProgress('u1')).toBeNull()
  })

  it.each([
    ['the profile', PROFILE, [PROFILE]],
    ['the stats', STATS, [HISTORY, STATS]],
    ['the history', HISTORY, [HISTORY, STATS]],
    ['the achievement check', CHECK, [LIST, CHECK]],
    ['the achievement list', LIST, [LIST, CHECK]],
  ])('AC-04 only reloads the failed part when %s fails', async (_name, key, expected) => {
    replies[key] = failReply
    await runAll('u1')
    calls = []
    serve('An', 1)

    await runAll('u1')

    expect([...calls].sort()).toEqual([...expected].sort())
    expect(seen()).toEqual({ name: 'An', games: 1, history: [1], achievements: ['An_ach'] })
  })

  it('AC-04 concurrent runs share the requests', async () => {
    await Promise.all([runAll('u1'), runAll('u1')])

    expect([...calls].sort()).toEqual(ALL)
  })

  it('AC-05 keeps a game finished while waiting for the server', async () => {
    const stats = deferred()
    const history = deferred()
    replies[STATS] = stats.promise
    replies[HISTORY] = history.promise
    const running = loads.recordsLoad.run('u1')

    game.recordFinishedGame('easy', RESULT)
    stats.resolve(statsOf(5))
    history.resolve(okReply([sessionOf(11)]))
    await running

    expect(recordsState().history.map((h) => h.wpm)).toEqual([42, 11])
    expect(recordsState().records).toMatchObject({
      totalGames: 6,
      totalWords: 57,
      bestWpm: { easy: 42 },
      bestAccuracy: { easy: 97 },
      bestScore: { easy: 900 },
    })
  })

  it('AC-05 does not keep games that were there before the load started', async () => {
    game.recordFinishedGame('easy', RESULT)

    await loads.recordsLoad.run('u1')

    expect(recordsState().history.map((h) => h.wpm)).toEqual([1])
    expect(recordsState().records.totalGames).toBe(1)
  })

  it.each([
    ['stats', STATS],
    ['history', HISTORY],
  ])('AC-07 keeps local records and history when %s fails', async (_name, key) => {
    game.recordFinishedGame('easy', RESULT)
    const before = recordsState()
    replies[key] = failReply

    await loads.recordsLoad.run('u1')

    expect(recordsState().records).toEqual(before.records)
    expect(recordsState().history).toEqual(before.history)
    expect(before.history).toHaveLength(1)
  })
})
