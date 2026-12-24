import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma, Prisma } from '@typing-adventure/db'
import { GET } from '@/app/api/analytics/mistake-heatmap/route'
import { safeMistakeMap } from '@/lib/mistake-map'

const auth = vi.hoisted(() => {
  const url = new URL(process.env.DATABASE_URL ?? '')
  const separator = url.search ? '&' : '?'
  process.env.DATABASE_URL = `${url.href}${separator}options=-c%20TimeZone%3DAsia/Ho_Chi_Minh`
  return { userId: null as string | null }
})

vi.mock('@/lib/auth', () => ({
  getSessionUser: async () =>
    auth.userId ? { id: auth.userId, email: 'me@int.test', name: 'Me' } : null,
}))

interface QueryModule {
  sumMistakesByKey(since: Date): Promise<Record<string, number>>
}

const modulePath = '@/lib/mistake-heatmap-query'
const loadQuery = () => import(modulePath) as Promise<QueryModule>

const runId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const prefix = `it-mh-${runId}-`
const uid = (name: string) => `${prefix}${name}`
const DAY = 24 * 60 * 60 * 1000
const since = new Date('2090-06-15T17:00:00.000Z')
const inPeriod = new Date(since.getTime() + DAY)

interface Session {
  mistakeMap: Prisma.InputJsonValue | typeof Prisma.JsonNull
  createdAt?: Date
}

const addSessions = (sessions: Session[]) =>
  prisma.gameSession.createMany({
    data: sessions.map((s) => ({
      userId: uid('player'),
      gameMode: 'challenge',
      level: 'hard',
      wpm: 10,
      cps: 1,
      accuracy: 90,
      score: 1,
      stars: 1,
      timeSeconds: 60,
      wordCount: 10,
      mistakeMap: s.mistakeMap,
      createdAt: s.createdAt ?? inPeriod,
    })),
  })

const cleanup = () => prisma.user.deleteMany({ where: { id: { startsWith: prefix } } })

const get = (query = '') =>
  GET(new Request(`http://localhost/api/analytics/mistake-heatmap${query}`))

async function heatmap(query = '') {
  const res = await get(query)
  expect(res.status).toBe(200)
  return (await res.json()) as { success: boolean; data: Record<string, number> }
}

beforeAll(async () => {
  const rows = await prisma.$queryRaw<{ schema: string; tz: string }[]>`
    select current_schema() as schema, current_setting('TimeZone') as tz`
  expect(rows[0].schema).toMatch(/^wt_[a-z0-9_]+$/)
  expect(rows[0].tz).toBe('Asia/Ho_Chi_Minh')
})

beforeEach(async () => {
  await prisma.user.createMany({
    data: [
      { id: uid('admin'), name: 'Admin', role: 'ADMIN' },
      { id: uid('player'), name: 'Player' },
    ],
  })
  auth.userId = uid('admin')
})

afterEach(cleanup)

afterAll(async () => {
  await prisma.$disconnect()
})

describe('integration: mistake heatmap', () => {
  it('AC-02: GET counts every session when the period has more than 10,000', async () => {
    const key = `many-${runId}`
    const total = 10_001
    const batch = 2_000
    const createdAt = new Date(Date.now() - 60 * 60 * 1000)
    for (let done = 0; done < total; done += batch) {
      const size = Math.min(batch, total - done)
      await addSessions(
        Array.from({ length: size }, () => ({ mistakeMap: { [key]: 1 }, createdAt })),
      )
    }
    const { data } = await heatmap('?period=weekly')
    expect(data[key]).toBe(total)
  })

  it('AC-03: malformed maps and non-number values are skipped', async () => {
    const { sumMistakesByKey } = await loadQuery()
    await addSessions([
      { mistakeMap: [1, 2, { a: 5 }] },
      { mistakeMap: 'a' },
      { mistakeMap: 7 },
      { mistakeMap: true },
      { mistakeMap: Prisma.JsonNull },
      { mistakeMap: {} },
      { mistakeMap: { a: '9', b: true, c: null, d: { a: 4 }, e: [3], f: 2 } },
      { mistakeMap: { a: 3, f: 1 } },
    ])
    expect(await sumMistakesByKey(since)).toEqual({ a: 3, f: 3 })
  })

  it('AC-04: totals equal the previous in-memory sum', async () => {
    const { sumMistakesByKey } = await loadQuery()
    await addSessions([
      { mistakeMap: { a: 3, A: 1, '1': 2, "'": 4, '"': 5, '\\': 6, ' ': 7, ấ: 8, zero: 0 } },
      { mistakeMap: { a: 0.5, A: 1.25, '1': 1, "'": 1, '"': 1, '\\': 1, ' ': 1, ấ: 1, đ: 2 } },
      { mistakeMap: { a: 1.25, ';': 9, '{}': 1, '%': 2, zero: 0, neg: -2 } },
    ])
    const sessions = await prisma.gameSession.findMany({
      where: { userId: uid('player') },
      select: { mistakeMap: true },
    })
    const expected: Record<string, number> = {}
    for (const session of sessions) {
      for (const [key, count] of Object.entries(safeMistakeMap(session.mistakeMap))) {
        expected[key] = (expected[key] ?? 0) + count
      }
    }
    expect(expected).toMatchObject({ a: 4.75, A: 2.25, '\\': 7, ấ: 9, zero: 0 })
    expect(await sumMistakesByKey(since)).toEqual(expected)
  })

  it('AC-05: since is inclusive and independent of the session TimeZone', async () => {
    const { sumMistakesByKey } = await loadQuery()
    await addSessions([
      { mistakeMap: { before: 1 }, createdAt: new Date(since.getTime() - 1) },
      { mistakeMap: { exact: 1 }, createdAt: since },
      { mistakeMap: { after: 1 }, createdAt: new Date(since.getTime() + 1) },
    ])
    expect(await sumMistakesByKey(since)).toEqual({ exact: 1, after: 1 })
  })

  it('AC-05: every period keeps its time range', async () => {
    const ages = [0, 2, 8, 40, 400]
    const key = (days: number) => `d${days}-${runId}`
    await addSessions(
      ages.map((days) => ({
        mistakeMap: { [key(days)]: 1 },
        createdAt: new Date(Date.now() - days * DAY),
      })),
    )
    const expected: Record<string, number[]> = {
      '?period=daily': [0],
      '?period=weekly': [0, 2],
      '': [0, 2],
      '?period=monthly': [0, 2, 8],
      '?period=all': [0, 2, 8, 40],
    }
    for (const [query, days] of Object.entries(expected)) {
      const { data } = await heatmap(query)
      expect(
        ages.filter((age) => key(age) in data),
        query,
      ).toEqual(days)
    }
  })

  it('AC-06: GET returns numbers per key and no meta', async () => {
    const key = `num-${runId}`
    await addSessions([
      { mistakeMap: { [key]: 2 }, createdAt: new Date() },
      { mistakeMap: { [key]: 3 }, createdAt: new Date() },
    ])
    const body = await heatmap('?period=daily')
    expect(Object.keys(body).sort()).toEqual(['data', 'success'])
    expect(body.success).toBe(true)
    expect(body.data[key]).toBe(5)
    expect(Object.values(body.data).every((v) => typeof v === 'number')).toBe(true)
  })

  it('AC-06: a period without sessions is an empty object', async () => {
    const { sumMistakesByKey } = await loadQuery()
    expect(await sumMistakesByKey(since)).toEqual({})
  })

  it('AC-06: anonymous gets 401 and a normal user gets 403', async () => {
    auth.userId = null
    expect((await get()).status).toBe(401)
    auth.userId = uid('player')
    expect((await get()).status).toBe(403)
  })

  it('AC-07: huge values do not break the other keys', async () => {
    const { sumMistakesByKey } = await loadQuery()
    await addSessions([
      { mistakeMap: { huge: 1e308, a: 1 } },
      { mistakeMap: { huge: 1e308, a: 2 } },
    ])
    const result = await sumMistakesByKey(since)
    expect(result.a).toBe(3)
    expect(Object.keys(result).sort()).toEqual(['a', 'huge'])
  })
})
