import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

interface StreakRecord {
  dayStreak: number
  maxDayStreak: number
  lastPlayDate: Date | null
}

let record: StreakRecord | null = null
const upsert = vi.fn(async (args: { update: StreakRecord; create: StreakRecord }) => {
  const { dayStreak, maxDayStreak, lastPlayDate } = record ? args.update : args.create
  record = { dayStreak, maxDayStreak, lastPlayDate }
  return record
})

vi.mock('@typing-adventure/db', () => ({
  prisma: {
    gameSession: { create: async () => ({ id: 's1' }) },
    userRecord: {
      findUnique: async () => record,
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
  vi.useFakeTimers({ toFake: ['Date'] })
  upsert.mockClear()
  record = null
  route = await import('../route')
})

afterEach(() => {
  vi.useRealTimers()
})

async function postAt(iso: string) {
  vi.setSystemTime(new Date(iso))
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
        mistakeMap: {},
      }),
    }),
  )
  expect(res.status).toBe(200)
  return upsert.mock.calls[upsert.mock.calls.length - 1][0]
}

describe('POST /api/sessions day streak', () => {
  it('AC-04 counts days in Vietnam time', async () => {
    record = { dayStreak: 1, maxDayStreak: 1, lastPlayDate: new Date('2026-12-23T13:00:00.000Z') }

    const morning = await postAt('2026-12-23T23:00:00.000Z')
    expect(morning.update).toMatchObject({
      dayStreak: 2,
      maxDayStreak: 2,
      lastPlayDate: new Date('2026-12-23T23:00:00.000Z'),
    })

    const later = await postAt('2026-12-24T01:00:00.000Z')
    expect(later.update).toMatchObject({ dayStreak: 2, maxDayStreak: 2 })
  })

  it('AC-04 restarts at 1 after a missed day and keeps the longest streak', async () => {
    record = { dayStreak: 5, maxDayStreak: 9, lastPlayDate: new Date('2026-12-22T13:00:00.000Z') }

    const { update } = await postAt('2026-12-24T01:00:00.000Z')
    expect(update).toMatchObject({ dayStreak: 1, maxDayStreak: 9 })
  })

  it('AC-04 starts at 1 for the first game', async () => {
    const { create } = await postAt('2026-12-23T23:00:00.000Z')
    expect(create).toMatchObject({
      dayStreak: 1,
      maxDayStreak: 1,
      lastPlayDate: new Date('2026-12-23T23:00:00.000Z'),
    })
  })
})
