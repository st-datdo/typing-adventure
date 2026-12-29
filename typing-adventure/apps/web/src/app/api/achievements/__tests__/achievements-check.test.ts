import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ACHIEVEMENTS } from '@typing-adventure/game-engine'

type Row = Record<string, unknown>
type Dir = 'asc' | 'desc'
interface FindFirstArgs {
  where: Row
  orderBy: Record<string, Dir> | Record<string, Dir>[]
  select?: Record<string, boolean>
}
interface CreateManyArgs {
  data: { userId: string; achievementId: string }[]
  skipDuplicates?: boolean
}

const db = vi.hoisted(() => ({
  records: [] as Record<string, unknown>[],
  sessions: [] as Record<string, unknown>[],
  achievements: [] as { userId: string; achievementId: string }[],
}))
const getSessionUser = vi.hoisted(() => vi.fn())

const isNotIn = (v: unknown): v is { notIn: unknown[] } =>
  typeof v === 'object' && v !== null && 'notIn' in v

const matches = (row: Row, where: Row) =>
  Object.entries(where).every(([k, v]) => (isNotIn(v) ? !v.notIn.includes(row[k]) : row[k] === v))

const createMany = vi.fn(async ({ data }: CreateManyArgs) => {
  db.achievements.push(...data)
  return { count: data.length }
})

const findFirst = vi.fn(async ({ where, orderBy }: FindFirstArgs) => {
  const orders = [orderBy].flat().flatMap((o) => Object.entries(o))
  const rows = db.sessions.filter((s) => matches(s, where))
  rows.sort((a, b) => {
    for (const [key, dir] of orders) {
      const diff = Number(a[key]) - Number(b[key])
      if (diff !== 0) return dir === 'desc' ? -diff : diff
    }
    return 0
  })
  return rows[0] ?? null
})

vi.mock('@typing-adventure/db', () => ({
  prisma: {
    userRecord: {
      findUnique: async ({ where }: { where: Row }) =>
        db.records.find((r) => matches(r, where)) ?? null,
    },
    gameSession: { findFirst: (args: FindFirstArgs) => findFirst(args) },
    userAchievement: {
      findMany: async ({ where }: { where: Row }) =>
        db.achievements.filter((a) => matches({ ...a }, where)),
      createMany: (args: CreateManyArgs) => createMany(args),
    },
  },
}))

vi.mock('@/lib/auth', () => ({ getSessionUser }))

let route: typeof import('../check/route')

const zero = { easy: 0, medium: 0, hard: 0 }

function addRecord(over: Row = {}) {
  db.records.push({
    userId: 'u1',
    bestWpm: zero,
    bestAccuracy: zero,
    bestScore: zero,
    totalGames: 0,
    totalWords: 0,
    dayStreak: 0,
    maxDayStreak: 0,
    lastPlayDate: null,
    ...over,
  })
}

function addSession(over: Row = {}) {
  db.sessions.push({
    id: `s${db.sessions.length}`,
    userId: 'u1',
    gameMode: 'classic',
    level: 'easy',
    wpm: 10,
    cps: 1,
    accuracy: 80,
    score: 10,
    stars: 1,
    timeSeconds: 30,
    wordCount: 5,
    maxCombo: 3,
    createdAt: new Date(1_700_000_000_000 + db.sessions.length * 60_000),
    ...over,
  })
}

function check(body: unknown) {
  return route.POST(
    new NextRequest('http://localhost/api/achievements/check', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  )
}

async function unlocks(body: unknown): Promise<string[]> {
  const res = await check(body)
  expect(res.status).toBe(200)
  const json = await res.json()
  expect(json.success).toBe(true)
  return json.data.newUnlocks
}

beforeEach(async () => {
  vi.resetModules()
  db.records.length = 0
  db.sessions.length = 0
  db.achievements.length = 0
  createMany.mockClear()
  findFirst.mockClear()
  getSessionUser.mockReset()
  getSessionUser.mockResolvedValue({ id: 'u1', email: 'u1@x.io', name: 'U1' })
  route = await import('../check/route')
})

describe('POST /api/achievements/check', () => {
  it('AC-01 stores and returns the achievements earned by the records in the DB', async () => {
    addRecord({ totalGames: 10, maxDayStreak: 3, bestWpm: { easy: 5, medium: 41, hard: 0 } })

    const ids = await unlocks({ goalStreak: 0 })

    expect([...ids].sort()).toEqual(['first_game', 'games_10', 'streak_3', 'wpm_20', 'wpm_40'])
    expect(createMany).toHaveBeenCalledTimes(1)
    const args = createMany.mock.calls[0][0]
    expect(args.skipDuplicates).toBe(true)
    expect(args.data).toEqual(ids.map((achievementId) => ({ userId: 'u1', achievementId })))
  })

  it('AC-01 finds session achievements spread over different games', async () => {
    addSession({ accuracy: 100 })
    addSession({ maxCombo: 50 })
    addSession({ cps: 5 })
    addSession({ level: 'easy', stars: 3 })
    addSession({ level: 'medium', stars: 3 })
    addSession({ level: 'hard', stars: 3 })
    for (let i = 0; i < 5; i++) addSession()

    const ids = await unlocks({ goalStreak: 0 })

    expect([...ids].sort()).toEqual(['combo_50', 'cps_5', 'perfect', 'three_star_all'])
  })

  it('AC-01 a second call creates nothing and returns no new unlocks', async () => {
    addRecord({ totalGames: 1 })

    expect(await unlocks({ goalStreak: 0 })).toEqual(['first_game'])
    expect(await unlocks({ goalStreak: 0 })).toEqual([])
    expect(createMany).toHaveBeenCalledTimes(1)
  })

  it('AC-02 ignores records, history and totalGames claimed in the body', async () => {
    const claimed = {
      date: '2026-12-24T00:00:00.000Z',
      level: 'easy',
      wpm: 120,
      cps: 10,
      accuracy: 100,
      time: 30,
      wordCount: 10,
      score: 999,
      stars: 3,
      maxCombo: 99,
    }
    const best = { easy: 120, medium: 120, hard: 120 }

    const ids = await unlocks({
      goalStreak: 0,
      totalGames: 100,
      records: {
        bestWpm: best,
        bestAccuracy: best,
        bestScore: best,
        totalGames: 100,
        totalWords: 1000,
        dayStreak: 30,
        lastPlayDate: null,
      },
      history: [claimed, { ...claimed, level: 'medium' }, { ...claimed, level: 'hard' }],
    })

    expect(ids).toEqual([])
    expect(createMany).not.toHaveBeenCalled()
  })

  it('AC-02 ignores records and sessions of other users', async () => {
    addRecord({ userId: 'u2', totalGames: 100, maxDayStreak: 30 })
    addSession({ userId: 'u2', accuracy: 100, maxCombo: 90, cps: 9 })

    expect(await unlocks({ goalStreak: 7 })).toEqual([])
    expect(createMany).not.toHaveBeenCalled()
  })

  it.each([
    ['negative', { goalStreak: -1 }],
    ['a string', { goalStreak: '7' }],
    ['a fraction', { goalStreak: 1.5 }],
    ['above the maximum', { goalStreak: 3651 }],
    ['inside malformed JSON', '{"goalStreak":'],
  ])('AC-02 returns 400 and writes nothing when goalStreak is %s', async (_name, body) => {
    addRecord({ totalGames: 100, maxDayStreak: 30 })

    const res = await check(body)

    expect(res.status).toBe(400)
    expect((await res.json()).success).toBe(false)
    expect(createMany).not.toHaveBeenCalled()
  })

  it('AC-02 returns 401 and writes nothing without a session', async () => {
    getSessionUser.mockResolvedValue(null)
    addRecord({ totalGames: 100 })

    const res = await check({ goalStreak: 0 })

    expect(res.status).toBe(401)
    expect(createMany).not.toHaveBeenCalled()
  })

  it('AC-02 returns 429 with Retry-After on the 61st call of a user in one minute', async () => {
    for (let i = 0; i < 60; i++) expect((await check({ goalStreak: 0 })).status).toBe(200)

    const res = await check({ goalStreak: 0 })

    expect(res.status).toBe(429)
    expect(Number(res.headers.get('Retry-After'))).toBeGreaterThan(0)
  })

  it.each([
    { maxDayStreak: 3, goals: ['goal_3'] },
    { maxDayStreak: 0, goals: [] },
    { maxDayStreak: 7, goals: ['goal_3', 'goal_7'] },
  ])(
    'AC-03 a claimed goalStreak of 7 is capped by maxDayStreak $maxDayStreak',
    async ({ maxDayStreak, goals }) => {
      addRecord({ totalGames: 1, maxDayStreak })

      const ids = await unlocks({ goalStreak: 7 })

      expect(ids).toContain('first_game')
      expect(ids.filter((id) => id.startsWith('goal_'))).toEqual(goals)
    },
  )

  it('AC-03 a missing goalStreak counts as 0', async () => {
    addRecord({ totalGames: 1, maxDayStreak: 7 })

    const ids = await unlocks({})

    expect(ids).toContain('streak_7')
    expect(ids.filter((id) => id.startsWith('goal_'))).toEqual([])
  })
})

describe('POST /api/achievements/check practice games', () => {
  const SKILL_IDS = ['combo_50', 'cps_5', 'perfect', 'three_star_all']

  const addQualifying = (over: Row = {}) => {
    for (const level of ['easy', 'medium', 'hard']) {
      addSession({ level, accuracy: 100, stars: 3, maxCombo: 50, cps: 5, ...over })
    }
  }

  it.each(['custom', 'weakPractice'])(
    'AC-04 %s games alone unlock no skill achievement',
    async (gameMode) => {
      addQualifying({ gameMode })

      expect(await unlocks({ goalStreak: 0 })).toEqual([])
      expect(createMany).not.toHaveBeenCalled()
    },
  )

  it('AC-04 better practice games do not hide qualifying normal games', async () => {
    addQualifying({ gameMode: 'custom', cps: 9, maxCombo: 90 })
    addQualifying({ gameMode: 'weakPractice', cps: 9, maxCombo: 90 })
    addQualifying()

    expect((await unlocks({ goalStreak: 0 })).sort()).toEqual(SKILL_IDS)
  })

  it('AC-04 custom cps 9 with classic cps 5 still unlocks cps_5', async () => {
    addSession({ gameMode: 'custom', cps: 9 })
    addSession({ cps: 5 })

    expect(await unlocks({ goalStreak: 0 })).toEqual(['cps_5'])
  })

  it('AC-06 keeps an unlocked perfect when the user only has practice games', async () => {
    db.achievements.push({ userId: 'u1', achievementId: 'perfect' })
    addRecord({ totalGames: 6 })
    addQualifying({ gameMode: 'custom' })
    addQualifying({ gameMode: 'weakPractice' })

    expect(await unlocks({ goalStreak: 0 })).toEqual(['first_game'])
    expect(db.achievements.map((a) => a.achievementId)).toEqual(['perfect', 'first_game'])
  })
})

describe('POST /api/achievements/check session queries', () => {
  const HISTORY_IDS = ['perfect', 'combo_50', 'cps_5', 'three_star_all']

  const unlock = (ids: string[]) =>
    db.achievements.push(...ids.map((achievementId) => ({ userId: 'u1', achievementId })))

  const ranked = { notIn: ['custom', 'weakPractice'] }

  const queries = () => findFirst.mock.calls.map(([{ where, orderBy }]) => ({ where, orderBy }))

  const byStars = ['easy', 'medium', 'hard'].map((level) => ({
    where: { userId: 'u1', level, gameMode: ranked },
    orderBy: { stars: 'desc' },
  }))

  it('AC-01 runs no session query once every history achievement is unlocked', async () => {
    unlock(HISTORY_IDS)
    addRecord({ totalGames: 1 })
    addSession({ accuracy: 100, maxCombo: 50, cps: 5, stars: 3 })

    expect(await unlocks({ goalStreak: 0 })).toEqual(['first_game'])
    expect(findFirst).not.toHaveBeenCalled()
  })

  it('AC-02 runs exactly 6 session queries when nothing is unlocked', async () => {
    await unlocks({ goalStreak: 0 })

    expect(findFirst).toHaveBeenCalledTimes(6)
    expect(queries()).toEqual(
      expect.arrayContaining([
        { where: { userId: 'u1', gameMode: ranked }, orderBy: { accuracy: 'desc' } },
        { where: { userId: 'u1', gameMode: ranked }, orderBy: { maxCombo: 'desc' } },
        { where: { userId: 'u1', gameMode: ranked }, orderBy: { cps: 'desc' } },
        ...byStars,
      ]),
    )
  })

  it.each([
    {
      id: 'perfect',
      games: [{ accuracy: 100 }],
      expected: [{ where: { userId: 'u1', gameMode: ranked }, orderBy: { accuracy: 'desc' } }],
    },
    {
      id: 'combo_50',
      games: [{ maxCombo: 50 }],
      expected: [{ where: { userId: 'u1', gameMode: ranked }, orderBy: { maxCombo: 'desc' } }],
    },
    {
      id: 'cps_5',
      games: [{ cps: 5 }],
      expected: [{ where: { userId: 'u1', gameMode: ranked }, orderBy: { cps: 'desc' } }],
    },
    {
      id: 'three_star_all',
      games: [
        { level: 'easy', stars: 3 },
        { level: 'medium', stars: 3 },
        { level: 'hard', stars: 3 },
      ],
      expected: byStars,
    },
  ])(
    'AC-03 only queries for $id when it is the last one locked',
    async ({ id, games, expected }) => {
      unlock(HISTORY_IDS.filter((other) => other !== id))
      addSession()
      games.forEach((game) => addSession(game))

      expect(await unlocks({ goalStreak: 0 })).toEqual([id])
      expect(queries()).toEqual(expected)
    },
  )

  it('AC-05 leaves practice modes out of every session query', async () => {
    await unlocks({ goalStreak: 0 })

    expect(findFirst).toHaveBeenCalledTimes(6)
    for (const [{ where }] of findFirst.mock.calls) {
      expect(where).toMatchObject({ userId: 'u1', gameMode: ranked })
    }
  })

  it('AC-04 selects only the mapped columns in every session query', async () => {
    await unlocks({ goalStreak: 0 })

    expect(findFirst).toHaveBeenCalled()
    for (const [{ select }] of findFirst.mock.calls) {
      expect(select).toEqual({
        createdAt: true,
        level: true,
        wpm: true,
        cps: true,
        accuracy: true,
        timeSeconds: true,
        wordCount: true,
        score: true,
        stars: true,
        maxCombo: true,
      })
      expect(select).not.toHaveProperty('mistakeMap')
      expect(select).not.toHaveProperty('textContent')
    }
  })

  it('AC-05 has a session query for every achievement that reads the history', async () => {
    const { SESSION_EVIDENCE_QUERIES } = await import('@/lib/achievement-evidence')
    const historyIds = ACHIEVEMENTS.filter((a) => a.check.length >= 2).map((a) => a.id)

    expect(Object.keys(SESSION_EVIDENCE_QUERIES).sort()).toEqual(historyIds.sort())
  })
})
