import { readFileSync } from 'node:fs'
import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

interface Query {
  text: string
  values: unknown[]
}

const db = vi.hoisted(() => ({
  queries: [] as { text: string; values: unknown[] }[],
  rows: [] as Record<string, unknown>[],
  total: 0,
  fail: false,
  findMany: vi.fn(),
  groupBy: vi.fn(),
  friendships: vi.fn(),
  viewer: null as { id: string; email: string; name: string } | null,
}))

vi.mock('@typing-adventure/db', async (importActual) => {
  const { Prisma } = await importActual<typeof import('@typing-adventure/db')>()
  const $queryRaw = async (first: unknown, ...values: unknown[]) => {
    const query = Array.isArray(first)
      ? Prisma.sql(first as unknown as TemplateStringsArray, ...(values as never[]))
      : (first as ReturnType<typeof Prisma.sql>)
    db.queries.push({ text: query.sql.replace(/\s+/g, ' '), values: query.values })
    if (db.fail) throw new Error('secret db detail')
    return /COUNT\s*\(\s*DISTINCT/i.test(query.sql) ? [{ total: db.total }] : db.rows
  }
  return {
    Prisma,
    prisma: {
      $queryRaw,
      gameSession: { findMany: db.findMany, groupBy: db.groupBy },
      friendship: { findMany: db.friendships },
    },
  }
})

vi.mock('@/lib/auth', () => ({ getSessionUser: async () => db.viewer }))

const { GET: getLeaderboard } = await import('../route')
const { GET: getFriends } = await import('../friends/route')

const publicBoard = (query = '') =>
  getLeaderboard(new NextRequest(`http://localhost/api/leaderboard${query}`))
const friendsBoard = (query = '') =>
  getFriends(new NextRequest(`http://localhost/api/leaderboard/friends${query}`))

const isCount = (q: Query) => /COUNT\s*\(\s*DISTINCT/i.test(q.text)
const pageQueries = () => db.queries.filter((q) => !isCount(q))
const countQueries = () => db.queries.filter(isCount)

const ROWS = [
  { userId: 'u2', name: 'Minh Anh', avatar: '🐯', wpm: 40, accuracy: 98, score: 800 },
  { userId: 'u1', name: null, avatar: '🐼', wpm: 30, accuracy: 95, score: 500 },
]

beforeEach(() => {
  db.queries.length = 0
  db.rows = ROWS
  db.total = 12
  db.fail = false
  db.viewer = { id: 'u1', email: 'u1@x.io', name: 'Me' }
  db.findMany.mockReset().mockRejectedValue(new Error('gameSession.findMany must not be used'))
  db.groupBy.mockReset().mockRejectedValue(new Error('gameSession.groupBy must not be used'))
  db.friendships.mockReset().mockResolvedValue([
    { initiatorId: 'u1', receiverId: 'u2' },
    { initiatorId: 'u3', receiverId: 'u1' },
  ])
})

describe('GET /api/leaderboard', () => {
  it('AC-01: deduplicates and paginates in SQL with bound parameters', async () => {
    await publicBoard('?mode=lesson&level=hard&limit=7&offset=21')
    expect(db.findMany).not.toHaveBeenCalled()
    expect(pageQueries()).toHaveLength(1)
    const [query] = pageQueries()
    expect(query.text).toMatch(/DISTINCT ON \(\s*"userId"\s*\)/i)
    expect(query.text).toMatch(/LIMIT \? OFFSET \?/i)
    expect(query.values).toEqual(expect.arrayContaining(['lesson', 'hard', 7, 21]))
  })

  it('AC-02: counts distinct users in SQL instead of grouping rows', async () => {
    await publicBoard('?mode=lesson&level=hard')
    expect(db.groupBy).not.toHaveBeenCalled()
    expect(countQueries()).toHaveLength(1)
    expect(countQueries()[0].values).toEqual(expect.arrayContaining(['lesson', 'hard']))
  })

  it('AC-06: keeps the full JSON body with masked names and meta', async () => {
    const res = await publicBoard('?limit=2&offset=4')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      success: true,
      data: [
        {
          rank: 5,
          userId: 'u2',
          name: 'Min***',
          avatar: '🐯',
          wpm: 40,
          accuracy: 98,
          score: 800,
        },
        { rank: 6, userId: 'u1', name: '***', avatar: '🐼', wpm: 30, accuracy: 95, score: 500 },
      ],
      meta: { total: 12, page: 3, limit: 2 },
    })
  })

  it('AC-06: a failing leaderboard query returns the same 500 body', async () => {
    db.fail = true
    const res = await publicBoard()
    expect(db.queries.length).toBeGreaterThan(0)
    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({ success: false, error: 'Failed to fetch leaderboard' })
  })

  it('AC-06: an invalid query returns 400 without touching the database', async () => {
    for (const query of ['?limit=101', '?limit=0', '?offset=-1', '?mode=nope', '?period=year']) {
      expect((await publicBoard(query)).status).toBe(400)
    }
    expect(db.queries).toEqual([])
  })
})

describe('GET /api/leaderboard/friends', () => {
  it('AC-05: asks SQL for at most 50 rows among me and my accepted friends', async () => {
    await friendsBoard('?mode=challenge&level=easy')
    expect(db.findMany).not.toHaveBeenCalled()
    expect(db.friendships.mock.calls[0][0].where.status).toBe('ACCEPTED')
    expect(pageQueries()).toHaveLength(1)
    const [query] = pageQueries()
    expect(query.text).toMatch(/DISTINCT ON \(\s*"userId"\s*\)/i)
    expect(query.values).toEqual(
      expect.arrayContaining(['challenge', 'easy', 'u1', 'u2', 'u3', 50, 0]),
    )
  })

  it('AC-06: keeps the full JSON body with raw names, isMe and no meta', async () => {
    const res = await friendsBoard()
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      success: true,
      data: [
        {
          rank: 1,
          userId: 'u2',
          name: 'Minh Anh',
          avatar: '🐯',
          wpm: 40,
          accuracy: 98,
          score: 800,
          isMe: false,
        },
        {
          rank: 2,
          userId: 'u1',
          name: '***',
          avatar: '🐼',
          wpm: 30,
          accuracy: 95,
          score: 500,
          isMe: true,
        },
      ],
    })
  })

  it('AC-06: a failing friends query returns the same 500 body', async () => {
    db.fail = true
    const res = await friendsBoard()
    expect(db.queries.length).toBeGreaterThan(0)
    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({
      success: false,
      error: 'Failed to fetch friends leaderboard',
    })
  })

  it('AC-06: an anonymous friends request returns 401', async () => {
    db.viewer = null
    const res = await friendsBoard()
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ success: false, error: 'Unauthorized' })
    expect(db.friendships).not.toHaveBeenCalled()
  })
})

describe('leaderboard index', () => {
  const read = (path: string) =>
    readFileSync(
      new URL(`../../../../../../../packages/db/prisma/${path}`, import.meta.url),
      'utf8',
    )

  it('AC-07: schema.prisma declares the leaderboard index on GameSession', () => {
    const model = read('schema.prisma').match(/model GameSession \{[\s\S]*?\n\}/)?.[0] ?? ''
    expect(model.replace(/\s+/g, '')).toContain(
      '@@index([gameMode,level,userId,score(sort:Desc),createdAt])',
    )
  })

  it('AC-07: the migration is a single CREATE INDEX statement', () => {
    const statements = read('migrations/20261224120000_leaderboard_index/migration.sql')
      .replace(/^\s*--.*$/gm, '')
      .split(';')
      .map((s) => s.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
    expect(statements).toHaveLength(1)
    expect(statements[0]).toMatch(
      /^CREATE INDEX "[^"]+" ON "GameSession" ?\("gameMode", "level", "userId", "score" DESC, "createdAt"\)$/,
    )
  })
})
