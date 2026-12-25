import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GET } from '../route'

const findUnique = vi.fn()

vi.mock('@typing-adventure/db', () => ({
  prisma: { user: { findUnique: (args: unknown) => findUnique(args) } },
}))

vi.mock('@/lib/auth', () => ({
  getSessionUser: async () => ({ id: 'u1', parentId: null }),
}))

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-23T23:00:00.000Z'))
  findUnique.mockReset()
})

afterEach(() => {
  vi.useRealTimers()
})

async function getRecords(records: Record<string, unknown> | null) {
  findUnique.mockResolvedValue({ id: 'u1', name: 'U1', records, achievements: [], raceResults: [] })
  const res = await GET(new NextRequest('http://localhost/api/users/u1'), {
    params: Promise.resolve({ id: 'u1' }),
  })
  expect(res.status).toBe(200)
  const { data } = await res.json()
  expect(data).toMatchObject({ id: 'u1', name: 'U1', achievements: [], raceResults: [] })
  return data.records
}

const recordsPlayedAt = (iso: string) => ({
  totalGames: 12,
  dayStreak: 5,
  maxDayStreak: 9,
  lastPlayDate: new Date(iso),
})

describe('GET /api/users/[id] day streak', () => {
  it('AC-07 asks the database for the last play date', async () => {
    await getRecords(null)
    expect(findUnique.mock.calls[0][0].select.records.select.lastPlayDate).toBe(true)
  })

  it('AC-07 keeps the streak when the last day was yesterday in Vietnam', async () => {
    expect(await getRecords(recordsPlayedAt('2026-12-22T17:00:00.000Z'))).toEqual({
      totalGames: 12,
      dayStreak: 5,
      maxDayStreak: 9,
    })
  })

  it('AC-07 answers 0 when the last day was two days ago in Vietnam', async () => {
    expect(await getRecords(recordsPlayedAt('2026-12-22T16:59:00.000Z'))).toEqual({
      totalGames: 12,
      dayStreak: 0,
      maxDayStreak: 9,
    })
  })

  it('AC-07 keeps null records', async () => {
    expect(await getRecords(null)).toBeNull()
  })
})
