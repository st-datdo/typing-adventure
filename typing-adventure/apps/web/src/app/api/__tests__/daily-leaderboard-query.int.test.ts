import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { prisma } from '@typing-adventure/db'
import { GET } from '@/app/api/daily-challenge/leaderboard/route'

const auth = vi.hoisted(() => ({ userId: '' }))

vi.mock('@/lib/auth', () => ({
  getSessionUser: async () => ({ id: auth.userId, email: 'me@int.test', name: 'Me' }),
}))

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

interface QueryModule {
  findDailyRanking(args: {
    dayKeys: string[]
    ageGroup?: string
    userIds?: string[]
    viewerId: string
    limit: number
  }): Promise<RankingRow[]>
}

interface Entry {
  rank: number
  name: string
  avatar: string
  score: number
  wpm: number
  accuracy: number
  days: number
  isMe: boolean
}

const modulePath = '@/lib/daily-leaderboard-query'
const loadQuery = () => import(modulePath) as Promise<QueryModule>

const runId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const prefix = `it-dl-${runId}-`
const uid = (name: string) => `${prefix}${name}`
const short = (rows: { userId: string }[]) => rows.map((r) => r.userId.replace(prefix, ''))

const PREVIOUS_SUNDAY = '2099-06-14'
const MONDAY = '2099-06-15'
const TODAY = '2099-06-17'
const SUNDAY = '2099-06-21'
const NEXT_MONDAY = '2099-06-22'

interface Result {
  user: string
  score: number
  dayKey?: string
  ageGroup?: string
  wpm?: number
  accuracy?: number
}

const addUsers = (names: string[], settings: Record<string, boolean | string> = {}) =>
  prisma.user.createMany({
    data: names.map((n) => ({ id: uid(n), name: n, avatar: `av-${n}`, settings })),
  })

const addResults = (results: Result[]) =>
  prisma.dailyChallengeResult.createMany({
    data: results.map((r) => ({
      userId: uid(r.user),
      dayKey: r.dayKey ?? TODAY,
      ageGroup: r.ageGroup ?? 'kid',
      score: r.score,
      wpm: r.wpm ?? 10,
      accuracy: r.accuracy ?? 90,
      timeSeconds: 60,
    })),
  })

async function cleanup() {
  await prisma.friendship.deleteMany({
    where: {
      OR: [{ initiatorId: { startsWith: prefix } }, { receiverId: { startsWith: prefix } }],
    },
  })
  await prisma.user.deleteMany({ where: { id: { startsWith: prefix } } })
}

async function board(viewer: string, query = '') {
  auth.userId = uid(viewer)
  const res = await GET(
    new NextRequest(`http://localhost/api/daily-challenge/leaderboard?${query}`),
  )
  expect(res.status).toBe(200)
  const body = (await res.json()) as {
    data: { dayKey: string; period: string; entries: Entry[]; me: Entry | null }
  }
  return body.data
}

const avatars = (entries: Entry[]) => entries.map((e) => e.avatar.replace('av-', ''))

beforeAll(async () => {
  const rows = await prisma.$queryRaw<{ schema: string }[]>`select current_schema() as schema`
  expect(rows[0].schema).toMatch(/^wt_[a-z0-9_]+$/)
})

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(`${TODAY}T03:00:00Z`))
})

afterEach(async () => {
  vi.useRealTimers()
  await cleanup()
})

afterAll(async () => {
  await prisma.$disconnect()
})

describe('integration: daily leaderboard query', () => {
  it('AC-01: returns at most limit + 1 rows however many players there are', async () => {
    const { findDailyRanking } = await loadQuery()
    const names = Array.from({ length: 12 }, (_, i) => `p${String(i).padStart(2, '0')}`)
    await addUsers(names)
    await addResults(names.map((user, i) => ({ user, score: 1000 - i })))

    const last = await findDailyRanking({ dayKeys: [TODAY], viewerId: uid('p11'), limit: 3 })
    expect(short(last)).toEqual(['p00', 'p01', 'p02', 'p11'])
    expect(last.map((r) => r.rank)).toEqual([1, 2, 3, 12])
    expect(last[0]).toEqual({
      rank: 1,
      userId: uid('p00'),
      name: 'p00',
      avatar: 'av-p00',
      score: 1000,
      wpm: 10,
      accuracySum: 90,
      days: 1,
    })

    const top = await findDailyRanking({ dayKeys: [TODAY], viewerId: uid('p01'), limit: 3 })
    expect(short(top)).toEqual(['p00', 'p01', 'p02'])
  })

  it('AC-01: an empty userIds list returns no rows', async () => {
    const { findDailyRanking } = await loadQuery()
    await addUsers(['a'])
    await addResults([{ user: 'a', score: 1 }])
    expect(
      await findDailyRanking({ dayKeys: [TODAY], userIds: [], viewerId: uid('a'), limit: 3 }),
    ).toEqual([])
  })

  it('AC-02 DC-06: day board counts today only', async () => {
    await addUsers(['a', 'b', 'old'])
    await addResults([
      { user: 'a', score: 500, wpm: 30, accuracy: 95 },
      { user: 'a', score: 900, dayKey: MONDAY, wpm: 99 },
      { user: 'b', score: 800, wpm: 40, accuracy: 98 },
      { user: 'old', score: 5000, dayKey: MONDAY },
    ])
    const data = await board('a', 'period=day')
    expect(data).toMatchObject({ dayKey: TODAY, period: 'day' })
    expect(
      data.entries.map((e) => [e.rank, e.avatar, e.score, e.wpm, e.accuracy, e.days, e.isMe]),
    ).toEqual([
      [1, 'av-b', 800, 40, 98, 1, false],
      [2, 'av-a', 500, 30, 95, 1, true],
    ])
  })

  it('AC-02 DC-06: week board sums Monday to Sunday, ties go by days then userId', async () => {
    await addUsers(['one', 'two', 'tiea', 'tieB', 'out'])
    await addResults([
      { user: 'one', score: 800, wpm: 40, accuracy: 98 },
      { user: 'one', score: 9000, dayKey: PREVIOUS_SUNDAY, wpm: 200 },
      { user: 'two', score: 300, dayKey: MONDAY, wpm: 25, accuracy: 90 },
      { user: 'two', score: 500, dayKey: SUNDAY, wpm: 20, accuracy: 95 },
      { user: 'two', score: 9000, dayKey: NEXT_MONDAY, wpm: 200 },
      { user: 'tiea', score: 100 },
      { user: 'tieB', score: 100 },
      { user: 'out', score: 9000, dayKey: PREVIOUS_SUNDAY },
      { user: 'out', score: 9000, dayKey: NEXT_MONDAY },
    ])
    const data = await board('two', 'period=week')
    expect(data.period).toBe('week')
    expect(data.entries.map((e) => [e.rank, e.avatar, e.score, e.wpm, e.accuracy, e.days])).toEqual(
      [
        [1, 'av-two', 800, 25, 93, 2],
        [2, 'av-one', 800, 40, 98, 1],
        [3, 'av-tieB', 100, 10, 90, 1],
        [4, 'av-tiea', 100, 10, 90, 1],
      ],
    )
    expect(data.me).toEqual(data.entries[0])
  })

  it('AC-02: a total above the int range is still a number', async () => {
    await addUsers(['a'])
    await addResults([
      { user: 'a', score: 2_000_000_000, dayKey: MONDAY },
      { user: 'a', score: 2_000_000_000 },
    ])
    expect((await board('a', 'period=week')).me?.score).toBe(4_000_000_000)
  })

  it('AC-03 DC-07: a hidden player takes no rank from others but sees their own', async () => {
    await addUsers(['hidden'], { hideFromLeaderboard: true })
    await addUsers(['empty'])
    await addUsers(['shown'], { hideFromLeaderboard: false })
    await addUsers(['text'], { hideFromLeaderboard: 'true' })
    await addResults([
      { user: 'hidden', score: 900 },
      { user: 'empty', score: 800 },
      { user: 'shown', score: 700 },
      { user: 'text', score: 600 },
    ])
    const asOther = await board('shown')
    expect(asOther.entries.map((e) => e.rank)).toEqual([1, 2, 3])
    expect(avatars(asOther.entries)).toEqual(['empty', 'shown', 'text'])
    expect(asOther.me?.rank).toBe(2)

    const asSelf = await board('hidden')
    expect(avatars(asSelf.entries)).toEqual(['hidden', 'empty', 'shown', 'text'])
    expect(asSelf.me).toMatchObject({ rank: 1, score: 900, isMe: true })
  })

  it('AC-04 DC-06: friends scope has me and accepted friends both ways, hidden ones too', async () => {
    await addUsers(['me', 'sent', 'received', 'pending', 'stranger'])
    await addUsers(['shy'], { hideFromLeaderboard: true })
    await prisma.friendship.createMany({
      data: [
        { initiatorId: uid('me'), receiverId: uid('sent'), status: 'ACCEPTED' },
        { initiatorId: uid('received'), receiverId: uid('me'), status: 'ACCEPTED' },
        { initiatorId: uid('me'), receiverId: uid('shy'), status: 'ACCEPTED' },
        { initiatorId: uid('pending'), receiverId: uid('me'), status: 'PENDING' },
      ],
    })
    await addResults(
      ['me', 'sent', 'received', 'shy', 'pending', 'stranger'].map((user, i) => ({
        user,
        score: 100 + i,
      })),
    )
    const data = await board('me', 'scope=friends')
    expect(avatars(data.entries)).toEqual(['shy', 'received', 'sent', 'me'])
    expect(data.me?.rank).toBe(4)
  })

  it('AC-04 DC-06: ageGroup keeps only results of that group', async () => {
    await addUsers(['kid', 'big', 'both'])
    await addResults([
      { user: 'kid', score: 200 },
      { user: 'big', score: 900, ageGroup: 'big' },
      { user: 'both', score: 100 },
      { user: 'both', score: 700, dayKey: MONDAY, ageGroup: 'big' },
    ])
    const data = await board('both', 'period=week&ageGroup=kid')
    expect(data.entries.map((e) => [e.rank, e.avatar, e.score])).toEqual([
      [1, 'av-kid', 200],
      [2, 'av-both', 100],
    ])
  })

  it('AC-05 DC-06: me keeps the real rank beyond the limit and is null without a result', async () => {
    await addUsers(['a', 'b', 'c', 'idle'])
    await addResults([
      { user: 'a', score: 300 },
      { user: 'b', score: 200 },
      { user: 'c', score: 100 },
      { user: 'idle', score: 999, dayKey: MONDAY },
    ])
    const data = await board('c', 'limit=1')
    expect(avatars(data.entries)).toEqual(['a'])
    expect(data.me).toMatchObject({ rank: 3, score: 100, isMe: true })

    const idle = await board('idle')
    expect(idle.me).toBeNull()
    expect(avatars(idle.entries)).toEqual(['a', 'b', 'c'])
  })
})
