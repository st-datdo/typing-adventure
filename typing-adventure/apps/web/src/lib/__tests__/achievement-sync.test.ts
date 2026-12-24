import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

interface Reply {
  status: number
  body: unknown
}

const CHECK = 'POST /api/achievements/check'
const LIST = 'GET /api/achievements'

const okReply = (data: unknown): Reply => ({ status: 200, body: { success: true, data } })
const failReply: Reply = { status: 500, body: { success: false, error: 'boom' } }
const listReply = (unlocked: string[]) =>
  okReply(
    ['first_game', 'games_10', 'perfect', 'wpm_20'].map((id) => ({
      id,
      icon: '',
      nameKey: '',
      descKey: '',
      unlocked: unlocked.includes(id),
      unlockedAt: null,
    })),
  )

let calls: { key: string; body: unknown }[]
let replies: Record<string, Reply | Promise<Reply>>
let sync: typeof import('../achievement-sync')
let records: typeof import('@/stores/records-store')
let goals: typeof import('@/stores/daily-goal-store')
let clear: typeof import('@/stores/clear-user-stores')

function deferred() {
  let resolve!: (reply: Reply) => void
  const promise = new Promise<Reply>((r) => {
    resolve = r
  })
  return { promise, resolve }
}

beforeEach(async () => {
  vi.resetModules()
  const mem = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
    clear: () => mem.clear(),
    key: () => null,
    length: 0,
  })
  calls = []
  replies = { [CHECK]: okReply({ newUnlocks: [] }), [LIST]: listReply([]) }
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${url}`
    calls.push({ key, body: init?.body ? JSON.parse(String(init.body)) : undefined })
    const reply = await replies[key]
    if (!reply) throw new Error(`unexpected request ${key}`)
    return new Response(JSON.stringify(reply.body), { status: reply.status })
  })
  sync = await import('../achievement-sync')
  records = await import('@/stores/records-store')
  goals = await import('@/stores/daily-goal-store')
  clear = await import('@/stores/clear-user-stores')
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const unlocked = () => records.useRecordsStore.getState().unlockedAchievements
const unlock = (ids: string[]) => records.useRecordsStore.getState().unlockAchievements(ids)
const setGoalStreak = (goalStreak: number) =>
  goals.useDailyGoalStore.setState((s) => ({ progress: { ...s.progress, goalStreak } }))

describe('syncAchievementsOnLogin', () => {
  it('AC-04 restores exactly the server list after the stores were cleared', async () => {
    unlock(['games_10'])
    clear.clearUserLocalStores()
    expect(unlocked()).toEqual([])
    replies[LIST] = listReply(['first_game', 'perfect'])

    await sync.syncAchievementsOnLogin()

    expect(unlocked()).toEqual(['first_game', 'perfect'])
  })

  it('AC-04 checks with only the goal streak before reading the list', async () => {
    setGoalStreak(4)

    await sync.syncAchievementsOnLogin()

    expect(calls).toEqual([
      { key: CHECK, body: { goalStreak: 4 } },
      { key: LIST, body: undefined },
    ])
  })

  it('AC-04 replaces local achievements the server does not have', async () => {
    unlock(['games_10'])
    replies[LIST] = listReply(['first_game'])

    await sync.syncAchievementsOnLogin()

    expect(unlocked()).toEqual(['first_game'])
  })

  it.each([
    ['check', CHECK],
    ['the list', LIST],
  ])('AC-06 keeps local achievements when %s fails', async (_name, key) => {
    unlock(['games_10'])
    replies[LIST] = listReply(['first_game'])
    replies[key] = failReply

    await sync.syncAchievementsOnLogin()

    expect(unlocked()).toEqual(['games_10'])
  })

  it.each([
    ['check', CHECK, okReply({ newUnlocks: ['first_game'] })],
    ['the list', LIST, listReply(['first_game'])],
  ])('AC-06 ignores %s answering after the stores were cleared', async (_name, key, reply) => {
    const late = deferred()
    replies[LIST] = listReply(['first_game'])
    replies[key] = late.promise

    const running = sync.syncAchievementsOnLogin()
    await vi.waitFor(() => expect(calls.map((c) => c.key)).toContain(key))
    clear.clearUserLocalStores()
    late.resolve(reply)
    await running

    expect(unlocked()).toEqual([])
  })

  it('AC-06 a late answer for the old profile does not touch the new profile', async () => {
    const late = deferred()
    replies[LIST] = late.promise
    const old = sync.syncAchievementsOnLogin()
    await vi.waitFor(() => expect(calls.map((c) => c.key)).toContain(LIST))

    clear.clearUserLocalStores()
    replies[LIST] = listReply(['perfect'])
    await sync.syncAchievementsOnLogin()
    late.resolve(listReply(['first_game', 'games_10']))
    await old

    expect(unlocked()).toEqual(['perfect'])
  })
})

describe('syncAchievementsAfterGame', () => {
  it('AC-05 sends the goal streak and adds the new unlocks without repeats', async () => {
    setGoalStreak(3)
    unlock(['first_game'])
    replies[CHECK] = okReply({ newUnlocks: ['first_game', 'wpm_20'] })

    await sync.syncAchievementsAfterGame()

    expect(calls).toEqual([{ key: CHECK, body: { goalStreak: 3 } }])
    expect(unlocked()).toEqual(['first_game', 'wpm_20'])
  })

  it('AC-06 keeps local achievements when check fails', async () => {
    unlock(['first_game'])
    replies[CHECK] = failReply

    await sync.syncAchievementsAfterGame()

    expect(unlocked()).toEqual(['first_game'])
  })

  it('AC-06 ignores a check answering after the stores were cleared', async () => {
    const late = deferred()
    replies[CHECK] = late.promise

    const running = sync.syncAchievementsAfterGame()
    await vi.waitFor(() => expect(calls).toHaveLength(1))
    clear.clearUserLocalStores()
    late.resolve(okReply({ newUnlocks: ['wpm_20'] }))
    await running

    expect(unlocked()).toEqual([])
  })
})
