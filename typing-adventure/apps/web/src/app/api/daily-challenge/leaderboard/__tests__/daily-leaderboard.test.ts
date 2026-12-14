import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

interface Row {
  userId: string
  dayKey: string
  ageGroup: string
  score: number
  wpm: number
  accuracy: number
  user: { name: string | null; avatar: string; settings: Record<string, unknown> }
}

const people = {
  u1: { name: 'Minh Anh', avatar: '🐯', settings: { ageGroup: 'kid' } },
  u2: { name: 'Bao Ngoc', avatar: '🐼', settings: { ageGroup: 'kid' } },
  u3: { name: 'Chi', avatar: '🦊', settings: { ageGroup: 'big' } },
  u4: { name: 'Duc Huy', avatar: '🐸', settings: { ageGroup: 'kid', hideFromLeaderboard: true } },
  u5: { name: 'Em Be', avatar: '🐣', settings: { ageGroup: 'kid' } },
}

function row(
  userId: keyof typeof people,
  dayKey: string,
  ageGroup: string,
  score: number,
  wpm = 20,
  accuracy = 90,
): Row {
  return { userId, dayKey, ageGroup, score, wpm, accuracy, user: people[userId] }
}

const ROWS: Row[] = [
  row('u1', '2026-12-11', 'kid', 500, 30, 95),
  row('u1', '2026-12-08', 'kid', 300),
  row('u2', '2026-12-11', 'kid', 800, 40, 98),
  row('u3', '2026-12-11', 'big', 650),
  row('u3', '2026-12-07', 'big', 100),
  row('u4', '2026-12-11', 'kid', 900),
  row('u5', '2026-12-03', 'kid', 5000),
]

const dailyFindMany = vi.fn(
  async (args: { where?: { dayKey?: { in?: string[] }; ageGroup?: string } }) => {
    const days = args?.where?.dayKey?.in
    const age = args?.where?.ageGroup
    return ROWS.filter((r) => (!days || days.includes(r.dayKey)) && (!age || r.ageGroup === age))
  },
)
const friendshipFindMany = vi.fn(async () => [{ initiatorId: 'u1', receiverId: 'u4' }])
let viewer: { id: string; email: string; name: string } | null = {
  id: 'u1',
  email: 'u1@x.io',
  name: 'Minh Anh',
}

vi.mock('@typing-adventure/db', () => ({
  prisma: {
    dailyChallengeResult: { findMany: (args: never) => dailyFindMany(args) },
    friendship: { findMany: () => friendshipFindMany() },
  },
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
  dailyFindMany.mockClear()
  friendshipFindMany.mockClear()
  viewer = { id: 'u1', email: 'u1@x.io', name: 'Minh Anh' }
  route = await import('../route')
})

afterEach(() => {
  vi.useRealTimers()
})

describe('GET /api/daily-challenge/leaderboard', () => {
  it('DC-06: day board ranks today results by score with my rank', async () => {
    const data = await board()
    expect(data.dayKey).toBe('2026-12-11')
    expect(data.period).toBe('day')
    expect(data.entries.map((e) => [e.rank, e.name, e.score])).toEqual([
      [1, 'Bao***', 800],
      [2, 'Chi', 650],
      [3, 'Min***', 500],
    ])
    expect(data.entries[0]).toMatchObject({
      avatar: '🐼',
      wpm: 40,
      accuracy: 98,
      days: 1,
      isMe: false,
    })
    expect(data.me).toMatchObject({ rank: 3, score: 500, isMe: true, name: 'Min***' })
  })

  it('DC-06: week board sums the Monday-Sunday scores and breaks ties by days played', async () => {
    const data = await board('?period=week')
    expect(data.period).toBe('week')
    expect(data.entries.map((e) => [e.rank, e.name, e.score, e.days])).toEqual([
      [1, 'Min***', 800, 2],
      [2, 'Bao***', 800, 1],
      [3, 'Chi', 750, 2],
    ])
    expect(data.me).toMatchObject({ rank: 1, score: 800, days: 2 })
  })

  it('DC-06: ageGroup filter keeps only that age group', async () => {
    const data = await board('?ageGroup=kid')
    expect(data.entries.map((e) => e.name)).toEqual(['Bao***', 'Min***'])
    expect(data.me).toMatchObject({ rank: 2 })
  })

  it('DC-06: friends scope keeps accepted friends and me', async () => {
    const data = await board('?scope=friends')
    expect(data.entries.map((e) => [e.rank, e.name, e.score])).toEqual([
      [1, 'Duc***', 900],
      [2, 'Min***', 500],
    ])
    expect(data.me).toMatchObject({ rank: 2 })
  })

  it('DC-06: limit cuts entries but keeps my rank', async () => {
    const data = await board('?limit=1')
    expect(data.entries).toHaveLength(1)
    expect(data.entries[0]).toMatchObject({ rank: 1, name: 'Bao***' })
    expect(data.me).toMatchObject({ rank: 3 })
  })

  it('DC-06: me is null when I have not played', async () => {
    viewer = { id: 'u9', email: 'u9@x.io', name: 'Nobody' }
    const data = await board()
    expect(data.me).toBeNull()
    expect(data.entries).toHaveLength(3)
  })

  it('DC-06: invalid query -> 400, unauthenticated -> 401', async () => {
    for (const q of ['?limit=51', '?limit=0', '?period=month', '?scope=world', '?ageGroup=adult']) {
      expect((await route.GET(get(q))).status).toBe(400)
    }
    viewer = null
    expect((await route.GET(get())).status).toBe(401)
  })

  it('DC-07: hidden user is left out of global board but sees self', async () => {
    const asOther = await board()
    expect(asOther.entries.map((e) => e.name)).not.toContain('Duc***')

    viewer = { id: 'u4', email: 'u4@x.io', name: 'Duc Huy' }
    const asSelf = await board()
    expect(asSelf.entries[0]).toMatchObject({ rank: 1, name: 'Duc***', score: 900, isMe: true })
    expect(asSelf.me).toMatchObject({ rank: 1 })
  })

  it('DC-07: entries expose only masked name, avatar and stats', async () => {
    const data = await board('?scope=friends')
    for (const entry of [...data.entries, data.me]) {
      expect(Object.keys(entry ?? {}).sort()).toEqual([
        'accuracy',
        'avatar',
        'days',
        'isMe',
        'name',
        'rank',
        'score',
        'wpm',
      ])
    }
    const json = JSON.stringify(data)
    expect(json).not.toMatch(/userId|email|settings|hideFromLeaderboard/)
    expect(json).not.toMatch(/"u[0-9]"/)
    expect(json).not.toContain('Duc Huy')
  })
})
