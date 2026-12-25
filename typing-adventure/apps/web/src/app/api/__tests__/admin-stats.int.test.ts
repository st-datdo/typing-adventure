import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@typing-adventure/db'
import { err } from '@/lib/api-response'
import { GET } from '@/app/api/admin/stats/route'

const guard = vi.hoisted(() => {
  const url = new URL(process.env.DATABASE_URL ?? '')
  const separator = url.search ? '&' : '?'
  process.env.DATABASE_URL = `${url.href}${separator}options=-c%20TimeZone%3DAsia/Ho_Chi_Minh`
  return { error: null as Response | null }
})

const db = vi.hoisted(() => ({
  calls: [] as { name: string; by?: unknown; rows: number }[],
  failOn: '',
}))

vi.mock('@typing-adventure/db', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@typing-adventure/db')>()
  const prisma = actual.prisma.$extends({
    query: {
      async $allOperations({ model, operation, args, query }) {
        const name = model ? `${model}.${operation}` : operation
        const call = { name, by: (args as { by?: unknown })?.by, rows: 0 }
        db.calls.push(call)
        if (name === db.failOn) throw new Error('secret db detail')
        const result: unknown = await query(args)
        if (Array.isArray(result)) call.rows = result.length
        return result
      },
    },
  })
  return { ...actual, prisma }
})

vi.mock('@/lib/admin-guard', () => ({
  requireAdmin: async () => ({ user: null, error: guard.error }),
}))

interface DayRange {
  rangeStart: Date
  lastDay: string
}

interface QueryModule {
  findDailySessionStats(
    args: DayRange,
  ): Promise<{ date: string; count: number; wpmTotal: number }[]>
  countDailyNewUsers(args: DayRange): Promise<{ date: string; count: number }[]>
  countActiveUsers(args: {
    todayStart: Date
    weekAgo: Date
    monthAgo: Date
  }): Promise<{ dau: number; wau: number; mau: number }>
}

const modulePath = '@/lib/admin-stats-query'
const loadQuery = () => import(modulePath) as Promise<QueryModule>

const NOW = new Date('2099-06-14T23:00:00.000Z')
const OLD = '2020-01-01T00:00:00.000Z'
const originalTz = process.env.TZ
const runId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const prefix = `it-stats-${runId}-`
const uid = (name: string) => `${prefix}${name}`

const zones = [
  { tz: 'UTC', offset: 0 },
  { tz: 'Asia/Ho_Chi_Minh', offset: -420 },
]

const TODAY_START = '2099-06-14T17:00:00.000Z'
const TODAY_END = '2099-06-15T17:00:00.000Z'
const WEEK_AGO = '2099-06-07T17:00:00.000Z'
const MONTH_AGO = '2099-05-15T17:00:00.000Z'
const RANGE_START = '2099-06-08T17:00:00.000Z'
const LABELS = [
  '2099-06-09',
  '2099-06-10',
  '2099-06-11',
  '2099-06-12',
  '2099-06-13',
  '2099-06-14',
  '2099-06-15',
]
const RANGE: DayRange = { rangeStart: new Date(RANGE_START), lastDay: '2099-06-15' }

const setZone = (zone: (typeof zones)[number]) => {
  process.env.TZ = zone.tz
  expect(new Date(NOW).getTimezoneOffset()).toBe(zone.offset)
}

const justBefore = (iso: string) => new Date(Date.parse(iso) - 1).toISOString()

const addUsers = (users: Record<string, string>) =>
  prisma.user.createMany({
    data: Object.entries(users).map(([name, at]) => ({ id: uid(name), createdAt: new Date(at) })),
  })

type Game = [user: string, at: string, wpm: number]

const addGames = (games: Game[]) =>
  prisma.gameSession.createMany({
    data: games.map(([user, at, wpm]) => ({
      userId: uid(user),
      gameMode: `m-${runId}`,
      level: 'hard',
      wpm,
      cps: 1,
      accuracy: 90,
      score: 1,
      stars: 1,
      timeSeconds: 60,
      wordCount: 10,
      createdAt: new Date(at),
    })),
  })

const byDate = <T extends { date: string }>(rows: T[]) =>
  [...rows].sort((a, b) => a.date.localeCompare(b.date))

const countSeries = (values: number[]) => LABELS.map((date, i) => ({ date, count: values[i] }))

const wpmSeries = (values: number[]) => LABELS.map((date, i) => ({ date, avgWpm: values[i] }))

async function stats(days: number) {
  db.calls.length = 0
  const res = await GET(new Request(`http://localhost/api/admin/stats?days=${days}`))
  expect(res.status).toBe(200)
  return (await res.json()).data
}

async function addFixture() {
  await addUsers({
    a: '2099-06-08T18:00:00.000Z',
    b: '2099-06-09T00:00:00.000Z',
    c: '2099-06-11T23:59:00.000Z',
    d: '2099-06-11T08:00:00.000Z',
    e: '2099-06-15T05:00:00.000Z',
    f: '2099-06-16T12:00:00.000Z',
  })
  await addGames([
    ['e', '2099-05-20T12:00:00.000Z', 70],
    ['d', '2099-06-07T18:00:00.000Z', 70],
    ['a', '2099-06-08T16:59:59.999Z', 100],
    ['a', '2099-06-08T18:00:00.000Z', 50],
    ['a', '2099-06-09T12:00:00.000Z', 40],
    ['b', '2099-06-09T13:00:00.000Z', 41],
    ['a', '2099-06-11T00:30:00.000Z', 10],
    ['c', '2099-06-11T12:00:00.000Z', 20],
    ['b', '2099-06-11T23:30:00.000Z', 21],
    ['b', '2099-06-13T05:00:00.000Z', 33],
    ['b', '2099-06-13T06:00:00.000Z', 34],
    ['a', '2099-06-14T10:00:00.000Z', 60],
    ['b', '2099-06-14T18:00:00.000Z', 71],
    ['a', '2099-06-15T01:00:00.000Z', 80],
    ['a', '2099-06-15T02:00:00.000Z', 81],
    ['c', '2099-06-15T03:00:00.000Z', 91],
    ['f', '2099-06-16T12:00:00.000Z', 99],
  ])
}

async function addNineDays() {
  const days = ['08', '09', '10', '11', '12', '13', '14', '15', '16']
  const times = ['00:00:00.000', '12:00:00.000', '23:59:59.999']
  const slots = days.flatMap((d) =>
    times.map((t, i) => ({
      name: `${d}-${i}`,
      at: `2099-06-${d}T${t}+07:00`,
      wpm: Number(d) * 10 + i,
    })),
  )
  await addUsers(Object.fromEntries(slots.map(({ name, at }) => [name, at])))
  await addGames(slots.map(({ name, at, wpm }): Game => [name, at, wpm]))
}

beforeAll(async () => {
  const rows = await prisma.$queryRaw<{ schema: string; tz: string }[]>`
    select current_schema() as schema, current_setting('TimeZone') as tz`
  expect(rows[0].schema).toMatch(/^wt_[a-z0-9_]+$/)
  expect(rows[0].tz).toBe('Asia/Ho_Chi_Minh')
})

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW })
})

afterEach(async () => {
  vi.useRealTimers()
  guard.error = null
  db.failOn = ''
  if (originalTz === undefined) delete process.env.TZ
  else process.env.TZ = originalTz
  await prisma.user.deleteMany({ where: { id: { startsWith: prefix } } })
})

afterAll(async () => {
  await prisma.$disconnect()
})

describe('integration: admin stats', () => {
  it.each(zones)('AC-01: daily queries return at most 7 grouped rows (TZ=$tz)', async (zone) => {
    setZone(zone)
    await addNineDays()
    const { findDailySessionStats, countDailyNewUsers } = await loadQuery()
    const sessions = await findDailySessionStats(RANGE)
    expect(sessions.length).toBeLessThanOrEqual(7)
    expect(byDate(sessions)).toEqual(
      LABELS.map((date) => ({
        date,
        count: 3,
        wpmTotal: Number(date.slice(8)) * 30 + 3,
      })),
    )
    const users = await countDailyNewUsers(RANGE)
    expect(users.length).toBeLessThanOrEqual(7)
    expect(byDate(users)).toEqual(LABELS.map((date) => ({ date, count: 3 })))
  })

  it.each(zones)('AC-01: GET reads grouped rows, at most 7 per query (TZ=$tz)', async (zone) => {
    setZone(zone)
    await addNineDays()
    await stats(7)
    const names = db.calls.map((c) => c.name)
    expect(names).not.toContain('GameSession.findMany')
    expect(names).not.toContain('User.findMany')
    const raw = db.calls.filter((c) => c.name === '$queryRaw')
    expect(raw.filter((c) => c.rows === 7)).toHaveLength(2)
    expect(Math.max(...raw.map((c) => c.rows))).toBe(7)
  })

  it.each(zones)('AC-02: each user counts once per active window (TZ=$tz)', async (zone) => {
    setZone(zone)
    await addUsers({ today: OLD, week: OLD, month: OLD, gone: OLD })
    await addGames([
      ['today', '2099-06-15T01:00:00.000Z', 10],
      ['today', '2099-06-15T02:00:00.000Z', 20],
      ['today', '2099-06-15T03:00:00.000Z', 30],
      ['today', '2099-06-10T03:00:00.000Z', 30],
      ['today', '2099-05-26T03:00:00.000Z', 30],
      ['week', '2099-06-10T05:00:00.000Z', 10],
      ['week', '2099-06-10T06:00:00.000Z', 10],
      ['month', '2099-05-26T05:00:00.000Z', 10],
      ['month', '2099-05-26T06:00:00.000Z', 10],
      ['gone', '2099-04-01T05:00:00.000Z', 10],
    ])
    expect(await stats(7)).toMatchObject({ dau: 1, wau: 2, mau: 3 })
    const { countActiveUsers } = await loadQuery()
    expect(
      await countActiveUsers({
        todayStart: new Date(TODAY_START),
        weekAgo: new Date(WEEK_AGO),
        monthAgo: new Date(MONTH_AGO),
      }),
    ).toEqual({ dau: 1, wau: 2, mau: 3 })
  })

  it('AC-02: GET does not group sessions by userId in Node', async () => {
    await stats(7)
    const groups = db.calls.filter((c) => c.name === 'GameSession.groupBy')
    expect(groups.map((c) => c.by)).toEqual([['gameMode']])
  })

  it.each(zones)('AC-03: GET returns the same fixed numbers (TZ=$tz)', async (zone) => {
    setZone(zone)
    await addFixture()
    const data = await stats(7)
    expect(data.dailySessions).toEqual(countSeries([3, 0, 2, 1, 2, 1, 4]))
    expect(data.wpmTrend).toEqual(wpmSeries([44, 0, 15, 21, 34, 60, 81]))
    expect(data.userGrowth).toEqual(countSeries([2, 0, 1, 1, 0, 0, 1]))
    expect(data).toMatchObject({ sessionsToday: 5, dau: 4, wau: 5, mau: 6 })
  })

  it.each(zones)(
    'AC-04: GET splits days at Vietnam midnight from rangeStart (TZ=$tz)',
    async (zone) => {
      setZone(zone)
      const times = {
        late: '2099-06-12T16:59:59.999Z',
        mid1: '2099-06-12T17:00:00.000Z',
        mid2: '2099-06-12T17:00:00.000Z',
        early: justBefore(RANGE_START),
        start: RANGE_START,
      }
      await addUsers(times)
      await addGames([
        ['late', times.late, 10],
        ['mid1', times.mid1, 20],
        ['mid2', times.mid2, 40],
        ['early', times.early, 90],
        ['start', times.start, 50],
      ])
      const pick = (values: Record<string, number>) => LABELS.map((date) => values[date] ?? 0)
      const counts = pick({ [LABELS[0]]: 1, '2099-06-12': 1, '2099-06-13': 2 })
      const wpm = pick({ [LABELS[0]]: 50, '2099-06-12': 10, '2099-06-13': 30 })
      const data = await stats(7)
      expect(data.dailySessions).toEqual(countSeries(counts))
      expect(data.userGrowth).toEqual(countSeries(counts))
      expect(data.wpmTrend).toEqual(wpmSeries(wpm))
    },
  )

  it.each(zones)('AC-04: daily queries ignore the DB session TimeZone (TZ=$tz)', async (zone) => {
    setZone(zone)
    const times = {
      early: justBefore(RANGE_START),
      start: RANGE_START,
      late: '2099-06-12T16:59:59.999Z',
      mid: '2099-06-12T17:00:00.000Z',
      last: justBefore(TODAY_END),
      over: TODAY_END,
    }
    await addUsers(times)
    await addGames(Object.entries(times).map(([name, at], i): Game => [name, at, i + 1]))
    const { findDailySessionStats, countDailyNewUsers } = await loadQuery()
    const expected = [
      { date: LABELS[0], count: 1, wpmTotal: 2 },
      { date: '2099-06-12', count: 1, wpmTotal: 3 },
      { date: '2099-06-13', count: 1, wpmTotal: 4 },
      { date: LABELS[6], count: 1, wpmTotal: 5 },
    ]
    expect(byDate(await findDailySessionStats(RANGE))).toEqual(expected)
    expect(byDate(await countDailyNewUsers(RANGE))).toEqual(
      expected.map(({ date, count }) => ({ date, count })),
    )
  })

  it.each(zones)('AC-04: active windows include their exact start (TZ=$tz)', async (zone) => {
    setZone(zone)
    const times = {
      today: TODAY_START,
      beforeToday: justBefore(TODAY_START),
      week: WEEK_AGO,
      beforeWeek: justBefore(WEEK_AGO),
      month: MONTH_AGO,
      beforeMonth: justBefore(MONTH_AGO),
    }
    await addUsers(Object.fromEntries(Object.keys(times).map((name) => [name, OLD])))
    await addGames(Object.entries(times).map(([name, at]): Game => [name, at, 10]))
    expect(await stats(7)).toMatchObject({ sessionsToday: 1, dau: 1, wau: 3, mau: 5 })
  })

  it.each(zones)('Vietnam day AC-06: today starts at 00:00 in Vietnam (TZ=$tz)', async (zone) => {
    setZone(zone)
    await addUsers({ a: OLD, b: OLD })
    await addGames([
      ['a', justBefore(TODAY_START), 90],
      ['b', justBefore(TODAY_START), 90],
      ['a', '2099-06-14T17:00:00.001Z', 30],
      ['b', '2099-06-14T22:00:00.000Z', 50],
    ])
    const data = await stats(7)
    expect(data).toMatchObject({ sessionsToday: 2, dau: 2 })
    expect(data.dailySessions.slice(-2)).toEqual([
      { date: '2099-06-14', count: 2 },
      { date: '2099-06-15', count: 2 },
    ])
    expect(data.wpmTrend.at(-1)).toEqual({ date: '2099-06-15', avgWpm: 40 })
    expect(data.userGrowth.at(-1)).toEqual({ date: '2099-06-15', count: 0 })
  })

  it('AC-05: the migrated database has the GameSession createdAt index', async () => {
    const rows = await prisma.$queryRaw<{ indexname: string; indexdef: string }[]>`
      select indexname::text, indexdef from pg_indexes
      where schemaname = current_schema() and tablename = 'GameSession'`
    const index = rows.find((r) => r.indexname === 'GameSession_createdAt_idx')
    expect(index?.indexdef ?? 'missing').toMatch(/\("createdAt"\)$/)
  })

  it('AC-05: a one-day filter over 20000 sessions uses the createdAt index', async () => {
    vi.useRealTimers()
    const rollback = new Error('rollback')
    let plan = ''
    await expect(
      prisma.$transaction(
        async (tx) => {
          await tx.user.createMany({
            data: Array.from({ length: 200 }, (_, i) => ({ id: uid(`bulk-${i}`) })),
          })
          await tx.$executeRaw`
            insert into "GameSession"
              (id, "userId", "gameMode", level, wpm, cps, accuracy, score, stars,
               "timeSeconds", "wordCount", "createdAt")
            select ${prefix}::text || i, ${uid('bulk-')}::text || (i % 200), 'bulk', 'hard', 40, 1, 90, 1, 1, 60, 10,
              timestamp '2098-01-01' + (i % 365) * interval '1 day' + (i % 1440) * interval '1 minute'
            from generate_series(1, 20000) as i`
          await tx.$executeRaw`analyze "GameSession"`
          const rows = await tx.$queryRaw<{ 'QUERY PLAN': string }[]>`
            explain select to_char("createdAt" + make_interval(mins => 420), 'YYYY-MM-DD'), count(*), sum(wpm) from "GameSession"
            where "createdAt" >= timestamp '2098-06-15' and "createdAt" < timestamp '2098-06-16'
            group by 1`
          plan = rows.map((r) => r['QUERY PLAN']).join('\n')
          throw rollback
        },
        { timeout: 60_000, maxWait: 10_000 },
      ),
    ).rejects.toBe(rollback)
    expect(plan).toContain('GameSession_createdAt_idx')
  }, 90_000)

  it('AC-06: days is clamped to 7-90 and the data keys stay the same', async () => {
    for (const [days, length] of [
      [1, 7],
      [999, 90],
    ]) {
      const data = await stats(days)
      expect(data.dailySessions).toHaveLength(length)
      expect(data.userGrowth).toHaveLength(length)
      expect(data.wpmTrend).toHaveLength(length)
      expect(Object.keys(data).sort()).toEqual([
        'activeRooms',
        'avgWpm',
        'dailySessions',
        'dau',
        'mau',
        'sessionsToday',
        'topWordPacks',
        'totalSessions',
        'totalUsers',
        'userGrowth',
        'wau',
        'wpmTrend',
      ])
    }
  })

  it('AC-06: requireAdmin blocks before any query', async () => {
    guard.error = err('Forbidden: admin only', 403)
    db.calls.length = 0
    const res = await GET(new Request('http://localhost/api/admin/stats'))
    expect(res.status).toBe(403)
    expect(db.calls).toEqual([])
  })

  it('AC-06: a database error returns 500 with the generic message', async () => {
    db.failOn = 'User.count'
    const res = await GET(new Request('http://localhost/api/admin/stats'))
    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({ success: false, error: 'Failed to fetch admin stats' })
  })
})
