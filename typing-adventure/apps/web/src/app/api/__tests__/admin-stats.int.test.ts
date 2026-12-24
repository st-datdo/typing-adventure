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

const NOW = new Date('2099-06-15T10:00:00.000Z')
const OLD = '2020-01-01T00:00:00.000Z'
const originalTz = process.env.TZ
const runId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const prefix = `it-stats-${runId}-`
const uid = (name: string) => `${prefix}${name}`

const UTC = {
  tz: 'UTC',
  offset: 0,
  todayStart: '2099-06-15T00:00:00.000Z',
  weekAgo: '2099-06-08T00:00:00.000Z',
  monthAgo: '2099-05-16T00:00:00.000Z',
  rangeStart: '2099-06-09T00:00:00.000Z',
  labels: [
    '2099-06-09',
    '2099-06-10',
    '2099-06-11',
    '2099-06-12',
    '2099-06-13',
    '2099-06-14',
    '2099-06-15',
  ],
}

type Zone = typeof UTC

const HCM: Zone = {
  tz: 'Asia/Ho_Chi_Minh',
  offset: -420,
  todayStart: '2099-06-14T17:00:00.000Z',
  weekAgo: '2099-06-07T17:00:00.000Z',
  monthAgo: '2099-05-15T17:00:00.000Z',
  rangeStart: '2099-06-08T17:00:00.000Z',
  labels: [
    '2099-06-08',
    '2099-06-09',
    '2099-06-10',
    '2099-06-11',
    '2099-06-12',
    '2099-06-13',
    '2099-06-14',
  ],
}

const zones = [UTC, HCM]

const setZone = (zone: Zone) => {
  process.env.TZ = zone.tz
  expect(new Date(NOW).getTimezoneOffset()).toBe(zone.offset)
}

const range = (zone: Zone): DayRange => ({
  rangeStart: new Date(zone.rangeStart),
  lastDay: zone.labels[6],
})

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

const countSeries = (zone: Zone, values: number[]) =>
  zone.labels.map((date, i) => ({ date, count: values[i] }))

const wpmSeries = (zone: Zone, values: number[]) =>
  zone.labels.map((date, i) => ({ date, avgWpm: values[i] }))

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
  const times = ['17:00:00.000', '20:00:00.000', '23:59:59.999']
  const slots = days.flatMap((d) =>
    times.map((t, i) => ({ name: `${d}-${i}`, at: `2099-06-${d}T${t}Z`, wpm: Number(d) * 10 + i })),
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
    const sessions = await findDailySessionStats(range(zone))
    expect(sessions.length).toBeLessThanOrEqual(7)
    expect(byDate(sessions)).toEqual(
      zone.labels.map((date) => ({
        date,
        count: 3,
        wpmTotal: Number(date.slice(8)) * 30 + 3,
      })),
    )
    const users = await countDailyNewUsers(range(zone))
    expect(users.length).toBeLessThanOrEqual(7)
    expect(byDate(users)).toEqual(zone.labels.map((date) => ({ date, count: 3 })))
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
        todayStart: new Date(zone.todayStart),
        weekAgo: new Date(zone.weekAgo),
        monthAgo: new Date(zone.monthAgo),
      }),
    ).toEqual({ dau: 1, wau: 2, mau: 3 })
  })

  it('AC-02: GET does not group sessions by userId in Node', async () => {
    await stats(7)
    const groups = db.calls.filter((c) => c.name === 'GameSession.groupBy')
    expect(groups.map((c) => c.by)).toEqual([['gameMode']])
  })

  it('AC-03: GET keeps the fixed numbers with the server in UTC', async () => {
    setZone(UTC)
    await addFixture()
    const data = await stats(7)
    expect(data.dailySessions).toEqual(countSeries(UTC, [2, 0, 3, 0, 2, 2, 3]))
    expect(data.wpmTrend).toEqual(wpmSeries(UTC, [41, 0, 17, 0, 34, 66, 84]))
    expect(data.userGrowth).toEqual(countSeries(UTC, [1, 0, 2, 0, 0, 0, 1]))
    expect(data).toMatchObject({ sessionsToday: 4, dau: 3, wau: 4, mau: 6 })
  })

  it('AC-03: GET keeps the fixed numbers with the server in UTC+7', async () => {
    setZone(HCM)
    await addFixture()
    const data = await stats(7)
    expect(data.dailySessions).toEqual(countSeries(HCM, [1, 2, 0, 3, 0, 2, 2]))
    expect(data.wpmTrend).toEqual(wpmSeries(HCM, [50, 41, 0, 17, 0, 34, 66]))
    expect(data.userGrowth).toEqual(countSeries(HCM, [1, 1, 0, 2, 0, 0, 0]))
    expect(data).toMatchObject({ sessionsToday: 5, dau: 4, wau: 5, mau: 6 })
  })

  it.each(zones)(
    'AC-04: GET splits days at UTC midnight from rangeStart (TZ=$tz)',
    async (zone) => {
      setZone(zone)
      const times = {
        late: '2099-06-12T23:59:59.999Z',
        mid1: '2099-06-13T00:00:00.000Z',
        mid2: '2099-06-13T00:00:00.000Z',
        early: justBefore(zone.rangeStart),
        start: zone.rangeStart,
      }
      await addUsers(times)
      await addGames([
        ['late', times.late, 10],
        ['mid1', times.mid1, 20],
        ['mid2', times.mid2, 40],
        ['early', times.early, 90],
        ['start', times.start, 50],
      ])
      const pick = (values: Record<string, number>) => zone.labels.map((date) => values[date] ?? 0)
      const counts = pick({ [zone.labels[0]]: 1, '2099-06-12': 1, '2099-06-13': 2 })
      const wpm = pick({ [zone.labels[0]]: 50, '2099-06-12': 10, '2099-06-13': 30 })
      const data = await stats(7)
      expect(data.dailySessions).toEqual(countSeries(zone, counts))
      expect(data.userGrowth).toEqual(countSeries(zone, counts))
      expect(data.wpmTrend).toEqual(wpmSeries(zone, wpm))
    },
  )

  it.each(zones)('AC-04: daily queries ignore the DB session TimeZone (TZ=$tz)', async (zone) => {
    setZone(zone)
    const over = new Date(Date.parse(`${zone.labels[6]}T00:00:00.000Z`) + 86_400_000).toISOString()
    const times = {
      early: justBefore(zone.rangeStart),
      start: zone.rangeStart,
      late: '2099-06-12T23:59:59.999Z',
      mid: '2099-06-13T00:00:00.000Z',
      last: justBefore(over),
      over,
    }
    await addUsers(times)
    await addGames(Object.entries(times).map(([name, at], i): Game => [name, at, i + 1]))
    const { findDailySessionStats, countDailyNewUsers } = await loadQuery()
    const expected = [
      { date: zone.labels[0], count: 1, wpmTotal: 2 },
      { date: '2099-06-12', count: 1, wpmTotal: 3 },
      { date: '2099-06-13', count: 1, wpmTotal: 4 },
      { date: zone.labels[6], count: 1, wpmTotal: 5 },
    ]
    expect(byDate(await findDailySessionStats(range(zone)))).toEqual(expected)
    expect(byDate(await countDailyNewUsers(range(zone)))).toEqual(
      expected.map(({ date, count }) => ({ date, count })),
    )
  })

  it.each(zones)('AC-04: active windows include their exact start (TZ=$tz)', async (zone) => {
    setZone(zone)
    const times = {
      today: zone.todayStart,
      beforeToday: justBefore(zone.todayStart),
      week: zone.weekAgo,
      beforeWeek: justBefore(zone.weekAgo),
      month: zone.monthAgo,
      beforeMonth: justBefore(zone.monthAgo),
    }
    await addUsers(Object.fromEntries(Object.keys(times).map((name) => [name, OLD])))
    await addGames(Object.entries(times).map(([name, at]): Game => [name, at, 10]))
    expect(await stats(7)).toMatchObject({ sessionsToday: 1, dau: 1, wau: 3, mau: 5 })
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
            explain select to_char("createdAt", 'YYYY-MM-DD'), count(*), sum(wpm) from "GameSession"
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
    db.failOn = 'RaceRoom.findMany'
    const res = await GET(new Request('http://localhost/api/admin/stats'))
    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({ success: false, error: 'Failed to fetch admin stats' })
  })
})
