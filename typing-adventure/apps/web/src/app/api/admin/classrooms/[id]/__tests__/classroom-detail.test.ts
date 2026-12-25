import { beforeEach, describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({
  queryRaw: vi.fn(),
  classroom: vi.fn(),
  records: vi.fn(),
  sessions: vi.fn(),
  aggregate: vi.fn(),
}))

vi.mock('@typing-adventure/db', () => ({
  prisma: {
    $queryRaw: db.queryRaw,
    classroom: { findFirst: db.classroom },
    userRecord: { findMany: db.records },
    gameSession: { findMany: db.sessions, aggregate: db.aggregate },
  },
}))

vi.mock('@/lib/admin-guard', () => ({
  requireAdmin: async () => ({ user: { id: 'teacher', role: 'ADMIN' }, error: null }),
}))

const { GET } = await import('../route')

const JOINED = new Date('2026-06-01T00:00:00.000Z')
const PLAYED = new Date('2026-06-15T10:00:00.000Z')
const EARLIER = new Date('2026-06-14T10:00:00.000Z')

const makeClassroom = (count: number) => ({
  id: 'c1',
  name: 'Class 1',
  description: 'Desc',
  inviteCode: 'invite',
  teacherId: 'teacher',
  members: Array.from({ length: count }, (_, i) => ({
    userId: `u${i}`,
    joinedAt: JOINED,
    user: { id: `u${i}`, name: `Name ${i}`, email: `u${i}@x.io`, avatar: '🐯' },
  })),
  assignments: [
    {
      id: 'a1',
      classroomId: 'c1',
      createdById: 'teacher',
      title: 'Homework',
      gameMode: 'lesson',
      level: 'easy',
      deadline: null,
      createdAt: JOINED,
      updatedAt: JOINED,
    },
  ],
})

const load = () =>
  GET(new Request('http://localhost/api/admin/classrooms/c1'), {
    params: Promise.resolve({ id: 'c1' }),
  })

const totalCalls = () => Object.values(db).reduce((sum, fn) => sum + fn.mock.calls.length, 0)

beforeEach(() => {
  db.classroom.mockReset().mockResolvedValue(makeClassroom(2))
  db.queryRaw.mockReset().mockResolvedValue([
    { userId: 'u0', wpm: 40, accuracy: 98, createdAt: PLAYED },
    { userId: 'u0', wpm: 35, accuracy: 91, createdAt: EARLIER },
  ])
  db.records.mockReset().mockResolvedValue([
    {
      userId: 'u0',
      totalGames: 7,
      bestWpm: { easy: 40, medium: 0, hard: 0 },
      lastPlayDate: PLAYED,
    },
  ])
  db.sessions
    .mockReset()
    .mockResolvedValue([
      { mistakeMap: { a: 2, b: 1 } },
      { mistakeMap: { b: 4, c: 'bad' } },
      { mistakeMap: null },
    ])
  db.aggregate.mockReset().mockResolvedValue({ _avg: { wpm: 37.6, accuracy: 94.4 } })
})

describe('GET /api/admin/classrooms/[id]', () => {
  it('AC-04: runs the same number of queries for 2 and 30 students', async () => {
    expect((await load()).status).toBe(200)
    const small = totalCalls()
    expect(db.queryRaw).toHaveBeenCalledTimes(1)

    Object.values(db).forEach((fn) => fn.mockClear())
    db.classroom.mockResolvedValue(makeClassroom(30))
    expect((await load()).status).toBe(200)
    expect(totalCalls()).toBe(small)
    expect(db.queryRaw).toHaveBeenCalledTimes(1)
  })

  it('AC-05: an empty class returns no students and never reads sessions', async () => {
    db.classroom.mockResolvedValue(makeClassroom(0))
    const res = await load()
    expect(res.status).toBe(200)
    const { data } = await res.json()
    expect(data.students).toEqual([])
    expect(data.classStats).toEqual({ avgWpm: 0, avgAccuracy: 0, topMistakes: [] })
    expect(db.queryRaw).not.toHaveBeenCalled()
    expect(db.sessions).not.toHaveBeenCalled()
  })

  it('AC-06: keeps the response shape and calculations', async () => {
    const res = await load()
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      success: true,
      data: {
        id: 'c1',
        name: 'Class 1',
        description: 'Desc',
        inviteCode: 'invite',
        students: [
          {
            userId: 'u0',
            name: 'Name 0',
            email: 'u0@x.io',
            avatar: '🐯',
            joinedAt: JOINED.toISOString(),
            totalGames: 7,
            bestWpm: { easy: 40, medium: 0, hard: 0 },
            lastPlayDate: PLAYED.toISOString(),
            recentSessions: [
              { wpm: 40, accuracy: 98, date: PLAYED.toISOString() },
              { wpm: 35, accuracy: 91, date: EARLIER.toISOString() },
            ],
          },
          {
            userId: 'u1',
            name: 'Name 1',
            email: 'u1@x.io',
            avatar: '🐯',
            joinedAt: JOINED.toISOString(),
            totalGames: 0,
            bestWpm: { easy: 0, medium: 0, hard: 0 },
            recentSessions: [],
          },
        ],
        assignments: [
          {
            id: 'a1',
            title: 'Homework',
            gameMode: 'lesson',
            level: 'easy',
            deadline: null,
            createdAt: JOINED.toISOString(),
          },
        ],
        classStats: {
          avgWpm: 38,
          avgAccuracy: 94,
          topMistakes: [
            { char: 'b', count: 5 },
            { char: 'a', count: 2 },
          ],
        },
      },
    })
  })

  it('AC-06: a failing session query returns the generic 500', async () => {
    db.queryRaw.mockRejectedValue(new Error('secret db detail'))
    const res = await load()
    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({
      success: false,
      error: 'Failed to fetch classroom details',
    })
  })
})
