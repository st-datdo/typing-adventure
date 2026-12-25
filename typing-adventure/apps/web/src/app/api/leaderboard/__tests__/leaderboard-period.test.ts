import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({ queries: [] as { text: string; values: unknown[] }[] }))

vi.mock('@typing-adventure/db', async (importActual) => {
  const { Prisma } = await importActual<typeof import('@typing-adventure/db')>()
  const $queryRaw = async (strings: TemplateStringsArray, ...values: unknown[]) => {
    const query = Prisma.sql(strings, ...(values as never[]))
    db.queries.push({ text: query.sql, values: query.values })
    return /COUNT\s*\(\s*DISTINCT/i.test(query.sql) ? [{ total: 0 }] : []
  }
  return { Prisma, prisma: { $queryRaw } }
})

const { GET } = await import('../route')

const originalTz = process.env.TZ

async function periodStarts(period: string, now: string) {
  vi.setSystemTime(new Date(now))
  const res = await GET(new NextRequest(`http://localhost/api/leaderboard?period=${period}`))
  expect(res.status).toBe(200)
  expect(db.queries).toHaveLength(2)
  expect(db.queries.filter((q) => /COUNT\s*\(\s*DISTINCT/i.test(q.text))).toHaveLength(1)
  return db.queries.map((q) =>
    q.values.filter((v) => v instanceof Date || /^\d{4}-\d{2}-\d{2}/.test(String(v))),
  )
}

beforeEach(() => {
  db.queries.length = 0
  vi.useFakeTimers({ toFake: ['Date'] })
})

afterEach(() => {
  vi.useRealTimers()
  if (originalTz === undefined) delete process.env.TZ
  else process.env.TZ = originalTz
})

describe.each([
  { tz: 'UTC', offset: 0 },
  { tz: 'Asia/Ho_Chi_Minh', offset: -420 },
])('GET /api/leaderboard period (AC-04: TZ=$tz)', ({ tz, offset }) => {
  beforeEach(() => {
    process.env.TZ = tz
    expect(new Date('2026-12-24T23:00:00Z').getTimezoneOffset()).toBe(offset)
  })

  it.each([
    ['2026-12-24T23:00:00.000Z', '2026-12-24T17:00:00.000Z'],
    ['2026-12-24T16:59:59.999Z', '2026-12-23T17:00:00.000Z'],
    ['2026-12-24T17:00:00.000Z', '2026-12-24T17:00:00.000Z'],
  ])('AC-02: daily at %s starts at %s in both queries', async (now, start) => {
    expect(await periodStarts('daily', now)).toEqual([[start], [start]])
  })

  it.each([
    ['2026-12-27T16:59:59.000Z', '2026-12-20T17:00:00.000Z'],
    ['2026-12-27T17:00:00.000Z', '2026-12-27T17:00:00.000Z'],
    ['2027-01-01T05:00:00.000Z', '2026-12-27T17:00:00.000Z'],
  ])('AC-03: weekly at %s starts at %s in both queries', async (now, start) => {
    expect(await periodStarts('weekly', now)).toEqual([[start], [start]])
  })

  it('AC-03: all has no date in either query', async () => {
    expect(await periodStarts('all', '2026-12-24T23:00:00.000Z')).toEqual([[], []])
    for (const { text } of db.queries) expect(text).not.toMatch(/"createdAt" >=/)
  })
})
