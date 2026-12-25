import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Row = Record<string, unknown>

interface FindManyArgs {
  where: { userId: string }
  orderBy: { createdAt: 'desc' }
  skip: number
  take: number
  select?: Record<string, boolean>
}

const HISTORY_KEYS = [
  'accuracy',
  'cps',
  'createdAt',
  'gameMode',
  'level',
  'maxCombo',
  'score',
  'stars',
  'timeSeconds',
  'wordCount',
  'wpm',
]

const ROW: Row = {
  id: 's1',
  userId: 'u1',
  gameMode: 'classic',
  level: 'easy',
  lessonIndex: null,
  wpm: 60,
  cps: 5,
  accuracy: 100,
  score: 3672,
  stars: 3,
  timeSeconds: 10,
  wordCount: 10,
  maxCombo: 51,
  mistakeMap: { a: 1 },
  textContent: 'secret',
  createdAt: new Date('2026-12-24T01:00:00.000Z'),
}

function pick(row: Row, select?: Record<string, boolean>): Row {
  if (!select) return row
  return Object.fromEntries(Object.entries(row).filter(([key]) => select[key]))
}

const findMany = vi.fn(async (args: FindManyArgs) => [pick(ROW, args.select)])
const count = vi.fn(async (_args: { where: { userId: string } }) => 1)
const create = vi.fn(async (args: { data: Row; select?: Record<string, boolean> }) =>
  pick({ ...ROW, ...args.data }, args.select),
)
const upsert = vi.fn(async (_args: { update: Row; create: Row }) => ({ id: 'r1' }))

vi.mock('@typing-adventure/db', () => ({
  prisma: {
    gameSession: {
      findMany: (args: never) => findMany(args),
      count: (args: never) => count(args),
      create: (args: never) => create(args),
    },
    userRecord: {
      findUnique: async () => null,
      upsert: (args: never) => upsert(args),
    },
  },
}))

vi.mock('@/lib/auth', () => ({
  getSessionUser: vi.fn(async () => ({ id: 'u1', email: 'u1@x.io', name: 'U1' })),
}))

type Route = typeof import('../route')
let route: Route

beforeEach(async () => {
  vi.resetModules()
  vi.clearAllMocks()
  route = await import('../route')
})

const get = (query = '') => route.GET(new NextRequest(`http://localhost/api/sessions${query}`))

describe('GET /api/sessions', () => {
  it('AC-02 returns only the history fields of the signed-in user', async () => {
    const res = await get()
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.data).toHaveLength(1)
    for (const item of body.data) expect(Object.keys(item).sort()).toEqual(HISTORY_KEYS)
    expect(findMany.mock.calls[0][0].where).toEqual({ userId: 'u1' })
    expect(findMany.mock.calls[0][0].orderBy).toEqual({ createdAt: 'desc' })
    expect(count.mock.calls[0][0].where).toEqual({ userId: 'u1' })
  })

  it('AC-03 accepts limit=100', async () => {
    const res = await get('?page=2&limit=100')
    expect(res.status).toBe(200)
    expect((await res.json()).meta).toEqual({ total: 1, page: 2, limit: 100 })
    expect(findMany.mock.calls[0][0]).toMatchObject({ skip: 100, take: 100 })
  })

  it('AC-03 rejects limit=101', async () => {
    const res = await get('?limit=101')
    expect(res.status).toBe(400)
    expect(findMany).not.toHaveBeenCalled()
  })

  it.each(
    ['page', 'limit'].flatMap((name) => ['abc', '0', '-1', '1.5'].map((value) => [name, value])),
  )('AC-04 rejects %s=%s without querying', async (name, value) => {
    const res = await get(`?${name}=${value}`)
    expect(res.status).toBe(400)
    expect((await res.json()).success).toBe(false)
    expect(findMany).not.toHaveBeenCalled()
    expect(count).not.toHaveBeenCalled()
  })

  it('AC-04 defaults to page 1 and limit 20', async () => {
    const res = await get()
    expect((await res.json()).meta).toEqual({ total: 1, page: 1, limit: 20 })
    expect(findMany.mock.calls[0][0]).toMatchObject({ skip: 0, take: 20 })
  })
})

describe('POST /api/sessions', () => {
  it('AC-05 answers with the id only and still saves the game and records', async () => {
    const res = await route.POST(
      new NextRequest('http://localhost/api/sessions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          gameMode: 'classic',
          level: 'easy',
          wpm: 60,
          cps: 5,
          accuracy: 100,
          score: 3672,
          stars: 3,
          timeSeconds: 10,
          wordCount: 10,
          maxCombo: 51,
          mistakeMap: { a: 1 },
        }),
      }),
    )
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ success: true, data: { id: 's1' } })
    expect(create).toHaveBeenCalledTimes(1)
    expect(create.mock.calls[0][0].data).toMatchObject({
      userId: 'u1',
      wpm: 60,
      mistakeMap: { a: 1 },
    })
    expect(upsert).toHaveBeenCalledTimes(1)
    expect(upsert.mock.calls[0][0].create).toMatchObject({
      bestWpm: { easy: 60, medium: 0, hard: 0 },
      bestScore: { easy: 3672, medium: 0, hard: 0 },
      totalGames: 1,
      totalWords: 10,
    })
  })
})
