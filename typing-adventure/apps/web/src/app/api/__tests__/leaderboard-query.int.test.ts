import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { prisma } from '@typing-adventure/db'
import { GET as getLeaderboard } from '@/app/api/leaderboard/route'
import { GET as getFriends } from '@/app/api/leaderboard/friends/route'

const auth = vi.hoisted(() => {
  const url = new URL(process.env.DATABASE_URL ?? '')
  const separator = url.search ? '&' : '?'
  process.env.DATABASE_URL = `${url.href}${separator}options=-c%20TimeZone%3DAsia/Ho_Chi_Minh`
  return { userId: '' }
})

vi.mock('@/lib/auth', () => ({
  getSessionUser: async () => ({ id: auth.userId, email: 'me@int.test', name: 'Me' }),
}))

interface Filter {
  mode: string
  level: string
  periodStart?: Date | null
}

interface BestSession {
  userId: string
  name: string | null
  avatar: string
  wpm: number
  accuracy: number
  score: number
}

interface QueryModule {
  findBestSessions(
    args: Filter & { userIds?: string[]; limit: number; offset: number },
  ): Promise<BestSession[]>
  countRankedUsers(args: Filter): Promise<number>
}

const modulePath = '@/lib/leaderboard-query'
const loadQuery = () => import(modulePath) as Promise<QueryModule>

const runId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const prefix = `it-lb-${runId}-`
const uid = (name: string) => `${prefix}${name}`
const short = (rows: { userId: string }[]) => rows.map((r) => r.userId.replace(prefix, ''))
const HIGH = 1_500_000_000

interface Game {
  user: string
  score: number
  mode?: string
  level?: string
  wpm?: number
  accuracy?: number
  createdAt?: Date
}

const addUsers = (names: string[]) =>
  prisma.user.createMany({ data: names.map((n) => ({ id: uid(n), name: `Name ${n}` })) })

const addGames = (games: Game[]) =>
  prisma.gameSession.createMany({
    data: games.map((g) => ({
      userId: uid(g.user),
      gameMode: g.mode ?? `m-${runId}`,
      level: g.level ?? 'hard',
      wpm: g.wpm ?? 10,
      cps: 1,
      accuracy: g.accuracy ?? 90,
      score: g.score,
      stars: 1,
      timeSeconds: 60,
      wordCount: 10,
      ...(g.createdAt ? { createdAt: g.createdAt } : {}),
    })),
  })

async function cleanup() {
  await prisma.friendship.deleteMany({ where: { initiatorId: { startsWith: prefix } } })
  await prisma.friendship.deleteMany({ where: { receiverId: { startsWith: prefix } } })
  await prisma.user.deleteMany({ where: { id: { startsWith: prefix } } })
}

async function board(query: string) {
  const res = await getLeaderboard(new NextRequest(`http://localhost/api/leaderboard?${query}`))
  expect(res.status).toBe(200)
  return (await res.json()) as {
    data: (BestSession & { rank: number })[]
    meta: { total: number; page: number; limit: number }
  }
}

async function friends(query: string) {
  const res = await getFriends(new NextRequest(`http://localhost/api/leaderboard/friends?${query}`))
  expect(res.status).toBe(200)
  return (await res.json()) as { data: (BestSession & { rank: number; isMe: boolean })[] }
}

const custom = { mode: `m-${runId}`, level: 'hard' }

beforeAll(async () => {
  const rows = await prisma.$queryRaw<{ schema: string; tz: string }[]>`
    select current_schema() as schema, current_setting('TimeZone') as tz`
  expect(rows[0].schema).toMatch(/^wt_[a-z0-9_]+$/)
  expect(rows[0].tz).toBe('Asia/Ho_Chi_Minh')
})

afterEach(cleanup)

afterAll(async () => {
  await prisma.$disconnect()
})

describe('integration: leaderboard query', () => {
  it('AC-01: findBestSessions returns one row per user with the stats of the best game', async () => {
    const { findBestSessions } = await loadQuery()
    await addUsers(['a', 'b', 'c'])
    await addGames([
      { user: 'a', score: 100, wpm: 99, accuracy: 100 },
      { user: 'a', score: 300, wpm: 31, accuracy: 93 },
      { user: 'a', score: 200, wpm: 88, accuracy: 99 },
      { user: 'b', score: 400, wpm: 41, accuracy: 94 },
      { user: 'b', score: 50, wpm: 77, accuracy: 98 },
      { user: 'c', score: 250, wpm: 26, accuracy: 92 },
      { user: 'c', score: 999, level: 'easy' },
      { user: 'c', score: 999, mode: `other-${runId}` },
    ])
    const best = (n: string, score: number, wpm: number, accuracy: number) => ({
      userId: uid(n),
      name: `Name ${n}`,
      avatar: '🧒',
      wpm,
      accuracy,
      score,
    })
    const all = [best('b', 400, 41, 94), best('a', 300, 31, 93), best('c', 250, 26, 92)]
    expect(await findBestSessions({ ...custom, limit: 50, offset: 0 })).toEqual(all)
    expect(await findBestSessions({ ...custom, limit: 2, offset: 0 })).toEqual(all.slice(0, 2))
    expect(await findBestSessions({ ...custom, limit: 2, offset: 2 })).toEqual(all.slice(2))
  })

  it('AC-01: GET /api/leaderboard lists each user once with the best game', async () => {
    await addUsers(['a', 'b'])
    await addGames([
      { user: 'a', mode: 'challenge', score: HIGH, wpm: 99 },
      { user: 'a', mode: 'challenge', score: HIGH + 2, wpm: 31 },
      { user: 'b', mode: 'challenge', score: HIGH + 1, wpm: 41 },
      { user: 'b', mode: 'challenge', score: HIGH - 1, wpm: 77 },
    ])
    const { data } = await board('mode=challenge&level=hard&limit=100')
    const mine = data.filter((r) => r.userId.startsWith(prefix))
    expect(mine.map((r) => [r.userId, r.score, r.wpm])).toEqual([
      [uid('a'), HIGH + 2, 31],
      [uid('b'), HIGH + 1, 41],
    ])
  })

  it('AC-02: countRankedUsers returns distinct users as a number', async () => {
    const { countRankedUsers } = await loadQuery()
    const periodStart = new Date('2026-06-15T00:00:00.000Z')
    expect(await countRankedUsers(custom)).toBe(0)
    await addUsers(['a', 'b', 'c'])
    await addGames(
      ['a', 'b', 'c'].flatMap((user) =>
        [1, 2, 3].map((score) => ({
          user,
          score,
          createdAt: new Date(user === 'c' ? '2026-06-14T00:00:00Z' : '2026-06-16T00:00:00Z'),
        })),
      ),
    )
    await addGames([{ user: 'a', score: 1, level: 'easy' }])
    expect(await countRankedUsers(custom)).toBe(3)
    expect(await countRankedUsers({ ...custom, periodStart })).toBe(2)
  })

  it('AC-02: meta.total grows by the number of new users, not games', async () => {
    const query = 'mode=challenge&level=hard&limit=1'
    const before = (await board(query)).meta.total
    await addUsers(['a', 'b', 'c'])
    await addGames(
      ['a', 'b', 'c'].flatMap((user) =>
        [1, 2, 3, 4].map((score) => ({ user, score, mode: 'challenge' })),
      ),
    )
    const { meta, data } = await board(query)
    expect(meta).toEqual({ total: before + 3, page: 1, limit: 1 })
    expect(data).toHaveLength(1)
  })

  it('AC-03: ties follow createdAt then userId and pages never overlap or skip', async () => {
    const { findBestSessions } = await loadQuery()
    const at = (minute: number) => new Date(Date.UTC(2026, 5, 15, 10, minute))
    await addUsers(['f', 'e', 'd', 'c', 'b', 'a'])
    await addGames([
      { user: 'e', score: 500, createdAt: at(5) },
      { user: 'c', score: 500, createdAt: at(5) },
      { user: 'a', score: 500, createdAt: at(9) },
      { user: 'f', score: 500, createdAt: at(20) },
      { user: 'f', score: 500, createdAt: at(1) },
      { user: 'b', score: 100, createdAt: at(0) },
      { user: 'd', score: 900, createdAt: at(30) },
      { user: 'd', score: 500, createdAt: at(0) },
    ])
    const once = await findBestSessions({ ...custom, limit: 50, offset: 0 })
    expect(short(once)).toEqual(['d', 'f', 'c', 'e', 'a', 'b'])
    const paged: BestSession[] = []
    for (let offset = 0; offset < 8; offset += 2) {
      const page = await findBestSessions({ ...custom, limit: 2, offset })
      expect(page.length).toBeLessThanOrEqual(2)
      paged.push(...page)
    }
    expect(paged).toEqual(once)
  })

  it('AC-04: periodStart is inclusive and independent of the session TimeZone', async () => {
    const { findBestSessions } = await loadQuery()
    const start = Date.UTC(2026, 5, 15, 17, 0, 0, 0)
    await addUsers(['before', 'exact', 'after'])
    await addGames([
      { user: 'before', score: 900, createdAt: new Date(start - 1) },
      { user: 'exact', score: 200, createdAt: new Date(start) },
      { user: 'exact', score: 800, createdAt: new Date(start - 1) },
      { user: 'after', score: 100, createdAt: new Date(start + 1) },
    ])
    const rows = await findBestSessions({
      ...custom,
      periodStart: new Date(start),
      limit: 50,
      offset: 0,
    })
    expect(short(rows)).toEqual(['exact', 'after'])
    expect(rows.map((r) => r.score)).toEqual([200, 100])
  })

  it('AC-04: GET daily and weekly ignore an old higher score', async () => {
    await addUsers(['a', 'old'])
    const old = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000)
    await addGames([
      { user: 'a', mode: 'challenge', score: HIGH + 9, createdAt: old },
      { user: 'a', mode: 'challenge', score: HIGH, createdAt: new Date() },
      { user: 'old', mode: 'challenge', score: HIGH + 8, createdAt: old },
    ])
    for (const period of ['daily', 'weekly']) {
      const { data } = await board(`mode=challenge&level=hard&limit=100&period=${period}`)
      const mine = data.filter((r) => r.userId.startsWith(prefix))
      expect(mine.map((r) => [r.userId, r.score])).toEqual([[uid('a'), HIGH]])
    }
  })

  it('AC-05: friends board has only me and accepted friends, one best row each', async () => {
    auth.userId = uid('me')
    await addUsers(['me', 'sent', 'received', 'pending', 'stranger'])
    await prisma.friendship.createMany({
      data: [
        { initiatorId: uid('me'), receiverId: uid('sent'), status: 'ACCEPTED' },
        { initiatorId: uid('received'), receiverId: uid('me'), status: 'ACCEPTED' },
        { initiatorId: uid('pending'), receiverId: uid('me'), status: 'PENDING' },
      ],
    })
    await addGames(
      ['me', 'sent', 'received', 'pending', 'stranger'].flatMap((user, i) =>
        [1, 100].map((base) => ({ user, mode: 'challenge', score: base * 10 + i })),
      ),
    )
    const body = await friends('mode=challenge&level=hard')
    expect(body).not.toHaveProperty('meta')
    expect(body.data.map((r) => [r.rank, r.userId, r.score, r.isMe])).toEqual([
      [1, uid('received'), 1002, false],
      [2, uid('sent'), 1001, false],
      [3, uid('me'), 1000, true],
    ])
  })

  it('AC-05: friends board stops at 50 rows', async () => {
    auth.userId = uid('me')
    const names = Array.from({ length: 54 }, (_, i) => `f${i}`)
    await addUsers(['me', ...names])
    await prisma.friendship.createMany({
      data: names.map((n) => ({
        initiatorId: uid('me'),
        receiverId: uid(n),
        status: 'ACCEPTED' as const,
      })),
    })
    await addGames(
      ['me', ...names].map((user, i) => ({ user, mode: 'challenge', score: 1000 - i })),
    )
    const { data } = await friends('mode=challenge&level=hard')
    expect(short(data)).toEqual(['me', ...names].slice(0, 50))
  })

  it('AC-05: an empty userIds list returns no rows', async () => {
    const { findBestSessions } = await loadQuery()
    await addUsers(['a'])
    await addGames([{ user: 'a', score: 1 }])
    expect(await findBestSessions({ ...custom, userIds: [], limit: 50, offset: 0 })).toEqual([])
  })

  it('AC-07: the migrated database has the leaderboard index', async () => {
    const rows = await prisma.$queryRaw<{ indexdef: string }[]>`
      select indexdef from pg_indexes
      where schemaname = current_schema() and tablename = 'GameSession'`
    expect(rows.map((r) => r.indexdef).join('\n')).toContain(
      '("gameMode", level, "userId", score DESC, "createdAt")',
    )
  })
})
