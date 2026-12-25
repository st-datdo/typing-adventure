import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

interface RankingRow {
  rank: number
  userId: string
  name: string | null
  avatar: string
  score: number
  wpm: number
  accuracySum: number
  days: number
}

function row(
  rank: number,
  userId: string,
  name: string,
  avatar: string,
  stats: Pick<RankingRow, 'score' | 'wpm' | 'accuracySum' | 'days'>,
): RankingRow {
  return { rank, userId, name, avatar, ...stats }
}

const ROWS: RankingRow[] = [
  row(1, 'u2', 'Bao Ngoc', '🐼', { score: 800, wpm: 40, accuracySum: 98, days: 1 }),
  row(2, 'u3', 'Chi', '🦊', { score: 750, wpm: 35, accuracySum: 185, days: 2 }),
  row(7, 'u1', 'Minh Anh', '🐯', { score: 500, wpm: 30, accuracySum: 271, days: 3 }),
]

const ENTRY_KEYS = ['accuracy', 'avatar', 'days', 'isMe', 'name', 'rank', 'score', 'wpm']

const findDailyRanking = vi.fn<(args: unknown) => Promise<RankingRow[]>>()
const friendshipFindMany =
  vi.fn<(args: unknown) => Promise<{ initiatorId: string; receiverId: string }[]>>()
let viewer: { id: string; email: string; name: string } | null = null

vi.mock('@/lib/daily-leaderboard-query', () => ({
  findDailyRanking: (args: unknown) => findDailyRanking(args),
}))

vi.mock('@typing-adventure/db', () => ({
  prisma: { friendship: { findMany: (args: unknown) => friendshipFindMany(args) } },
}))

vi.mock('@/lib/auth', () => ({
  getSessionUser: async () => viewer,
}))

type Route = typeof import('../route')
let route: Route

function get(query = '') {
  return new NextRequest(`http://localhost/api/daily-challenge/leaderboard${query}`)
}

async function board(query = '') {
  const res = await route.GET(get(query))
  expect(res.status).toBe(200)
  const body = await res.json()
  expect(body.success).toBe(true)
  return body.data as {
    dayKey: string
    period: string
    entries: Record<string, unknown>[]
    me: Record<string, unknown> | null
  }
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-11T03:00:00Z'))
  vi.resetModules()
  findDailyRanking.mockReset().mockResolvedValue(ROWS)
  friendshipFindMany.mockReset().mockResolvedValue([
    { initiatorId: 'u1', receiverId: 'u4' },
    { initiatorId: 'u5', receiverId: 'u1' },
  ])
  viewer = { id: 'u1', email: 'u1@x.io', name: 'Minh Anh' }
  route = await import('../route')
})

afterEach(() => {
  vi.useRealTimers()
})

describe('GET /api/daily-challenge/leaderboard', () => {
  it('AC-02: day board asks for today only with the default limit', async () => {
    const data = await board()
    expect(data).toMatchObject({ dayKey: '2026-12-11', period: 'day' })
    expect(findDailyRanking).toHaveBeenCalledTimes(1)
    const args = findDailyRanking.mock.calls[0][0] as Record<string, unknown>
    expect(args).toMatchObject({ dayKeys: ['2026-12-11'], viewerId: 'u1', limit: 20 })
    expect(args.ageGroup).toBeUndefined()
    expect(args.userIds).toBeUndefined()
    expect(friendshipFindMany).not.toHaveBeenCalled()
  })

  it('AC-02: week board asks for Monday to Sunday', async () => {
    const data = await board('?period=week')
    expect(data).toMatchObject({ dayKey: '2026-12-11', period: 'week' })
    expect(findDailyRanking.mock.calls[0][0]).toMatchObject({
      dayKeys: [
        '2026-12-07',
        '2026-12-08',
        '2026-12-09',
        '2026-12-10',
        '2026-12-11',
        '2026-12-12',
        '2026-12-13',
      ],
    })
  })

  it('AC-04: friends scope passes me and accepted friends, ageGroup is forwarded', async () => {
    await board('?scope=friends&ageGroup=kid')
    expect(friendshipFindMany.mock.calls[0][0]).toMatchObject({
      where: { status: 'ACCEPTED', OR: [{ initiatorId: 'u1' }, { receiverId: 'u1' }] },
    })
    const args = findDailyRanking.mock.calls[0][0] as { userIds: string[]; ageGroup: string }
    expect(args.ageGroup).toBe('kid')
    expect([...args.userIds].sort()).toEqual(['u1', 'u4', 'u5'])
  })

  it('AC-05: my row beyond the limit is me only, not an entry', async () => {
    const data = await board('?limit=2')
    expect(findDailyRanking.mock.calls[0][0]).toMatchObject({ limit: 2 })
    const stats = { score: 800, wpm: 40, accuracy: 98, days: 1 }
    expect(data.entries).toHaveLength(2)
    expect(data.entries[0]).toEqual({
      rank: 1,
      name: 'Bao***',
      avatar: '🐼',
      isMe: false,
      ...stats,
    })
    expect(data.entries[1]).toMatchObject({ rank: 2, name: 'C***', accuracy: 93, isMe: false })
    expect(data.me).toMatchObject({ rank: 7, name: 'Min***', accuracy: 90, days: 3, isMe: true })
  })

  it('AC-05: my row within the limit is both an entry and me', async () => {
    const data = await board('?limit=7')
    expect(data.entries).toHaveLength(3)
    expect(data.entries[2]).toEqual(data.me)
  })

  it('AC-05: me is null when I have not played', async () => {
    viewer = { id: 'u9', email: 'u9@x.io', name: 'Nobody' }
    const data = await board()
    expect(data.me).toBeNull()
    expect(data.entries).toHaveLength(3)
  })

  it('AC-06 DC-07: entries and me expose only masked name, avatar and stats', async () => {
    findDailyRanking.mockResolvedValue(
      ROWS.map((r) => ({
        ...r,
        email: `${r.userId}@x.io`,
        settings: { hideFromLeaderboard: true },
      })),
    )
    const data = await board()
    for (const entry of [...data.entries, data.me]) {
      expect(Object.keys(entry ?? {}).sort()).toEqual(ENTRY_KEYS)
    }
    const json = JSON.stringify(data)
    expect(json).not.toMatch(/userId|email|settings|hideFromLeaderboard|accuracySum/)
    expect(json).not.toMatch(/"u[0-9]"/)
    expect(json).not.toContain('Minh Anh')
    expect(json).not.toContain('Chi')
  })

  it('AC-06: invalid query -> 400, unauthenticated -> 401, no query is run', async () => {
    for (const q of ['?limit=51', '?limit=0', '?period=month', '?scope=world', '?ageGroup=adult']) {
      expect((await route.GET(get(q))).status).toBe(400)
    }
    viewer = null
    expect((await route.GET(get())).status).toBe(401)
    expect(findDailyRanking).not.toHaveBeenCalled()
  })

  it('AC-06: a failing query returns 500 with a generic message', async () => {
    findDailyRanking.mockRejectedValue(new Error('relation "DailyChallengeResult" is broken'))
    const res = await route.GET(get())
    expect(res.status).toBe(500)
    const text = await res.text()
    expect(text).toContain('Failed to fetch daily leaderboard')
    expect(text).not.toContain('relation')
  })
})
