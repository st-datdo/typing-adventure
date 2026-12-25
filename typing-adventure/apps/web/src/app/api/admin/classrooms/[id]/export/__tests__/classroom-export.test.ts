import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GET } from '../route'

const HEADER =
  'Name,Email,Total Games,Best WPM (Easy),Best WPM (Medium),Best WPM (Hard),Day Streak,Last Played'

const findFirst = vi.fn()
const findMany = vi.fn()

vi.mock('@typing-adventure/db', () => ({
  prisma: {
    classroom: { findFirst: (args: unknown) => findFirst(args) },
    userRecord: { findMany: (args: unknown) => findMany(args) },
  },
}))

vi.mock('@/lib/admin-guard', () => ({
  requireAdmin: async () => ({ user: { id: 'teacher' }, error: null }),
}))

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-23T23:00:00.000Z'))
  findFirst.mockReset()
  findMany.mockReset()
})

afterEach(() => {
  vi.useRealTimers()
})

async function exportLines(lastPlayDates: Record<string, string | null>) {
  const ids = Object.keys(lastPlayDates)
  findFirst.mockResolvedValue({
    id: 'c1',
    name: 'Class 1',
    members: ids.map((id) => ({
      userId: id,
      user: { id, name: id, email: `${id}@example.com` },
    })),
  })
  findMany.mockResolvedValue(
    Object.entries(lastPlayDates).flatMap(([userId, iso]) =>
      iso === null
        ? []
        : [
            {
              userId,
              totalGames: 12,
              bestWpm: { easy: 10, medium: 20, hard: 30 },
              dayStreak: 5,
              lastPlayDate: new Date(iso),
            },
          ],
    ),
  )
  const res = await GET(new Request('http://localhost/api/admin/classrooms/c1/export'), {
    params: Promise.resolve({ id: 'c1' }),
  })
  expect(res.status).toBe(200)
  return (await res.text()).split('\n')
}

describe('GET /api/admin/classrooms/[id]/export', () => {
  it('AC-03 zeroes a broken streak and keeps a live one by Vietnam days', async () => {
    const [header, ...rows] = await exportLines({
      broken: '2026-12-22T16:59:00.000Z',
      yesterday: '2026-12-22T17:00:00.000Z',
      today: '2026-12-23T18:00:00.000Z',
    })
    const column = header.split(',').indexOf('Day Streak')
    expect(rows.map((row) => [row.split(',')[0], row.split(',')[column]])).toEqual([
      ['broken', '0'],
      ['yesterday', '5'],
      ['today', '5'],
    ])
  })

  it('AC-04 writes the last played day in Vietnam time', async () => {
    const [header, row] = await exportLines({ early: '2026-12-09T23:00:00.000Z' })
    expect(row.split(',')[header.split(',').indexOf('Last Played')]).toBe('2026-12-10')
  })

  it('AC-05 keeps the header and the row of a student without a record', async () => {
    expect(await exportLines({ newbie: null, today: '2026-12-23T18:00:00.000Z' })).toEqual([
      HEADER,
      'newbie,newbie@example.com,0,0,0,0,0,Never',
      'today,today@example.com,12,10,20,30,5,2026-12-24',
    ])
  })
})
