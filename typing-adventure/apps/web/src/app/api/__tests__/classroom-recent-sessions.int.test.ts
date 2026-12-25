import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@typing-adventure/db'
import { GET } from '@/app/api/admin/classrooms/[id]/route'

const admin = vi.hoisted(() => {
  const url = new URL(process.env.DATABASE_URL ?? '')
  const separator = url.search ? '&' : '?'
  process.env.DATABASE_URL = `${url.href}${separator}options=-c%20TimeZone%3DAsia/Ho_Chi_Minh`
  return { id: '' }
})

vi.mock('@/lib/admin-guard', () => ({
  requireAdmin: async () => ({ user: { id: admin.id, role: 'ADMIN' }, error: null }),
}))

interface RecentSession {
  userId: string
  wpm: number
  accuracy: number
  createdAt: Date
}

interface QueryModule {
  RECENT_SESSIONS_PER_STUDENT: number
  findRecentSessionsByUser(userIds: string[], perUser?: number): Promise<RecentSession[]>
}

const modulePath = '@/lib/recent-sessions-query'
const loadQuery = () => import(modulePath) as Promise<QueryModule>

const runId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const prefix = `it-crs-${runId}-`
const uid = (name: string) => `${prefix}${name}`
const classroomId = uid('class')

const BUSY_START = Date.UTC(2026, 5, 15, 17, 0, 0, 123)
const QUIET_START = Date.UTC(2026, 4, 1, 17, 0, 0, 456)
const MINUTE = 60_000

const makeGames = (user: string, count: number, start: number) =>
  Array.from({ length: count }, (_, i) => ({
    id: uid(`${user}-${i}`),
    userId: uid(user),
    gameMode: 'lesson',
    level: 'easy',
    wpm: 10 + (i % 90),
    cps: 1,
    accuracy: 50 + (i % 50),
    score: 1,
    stars: 1,
    timeSeconds: 60,
    wordCount: 10,
    createdAt: new Date(start + i * MINUTE),
  }))

const busyGames = makeGames('busy', 500, BUSY_START)
const quietGames = makeGames('quiet', 5, QUIET_START)
const outsiderGames = makeGames('outsider', 20, BUSY_START + 1000 * MINUTE)

const newest = (games: ReturnType<typeof makeGames>, count: number) =>
  [...games].reverse().slice(0, count)

const asResponse = (games: ReturnType<typeof makeGames>) =>
  games.map((g) => ({ wpm: g.wpm, accuracy: g.accuracy, date: g.createdAt.toISOString() }))

const asRows = (games: ReturnType<typeof makeGames>) =>
  games.map((g) => ({
    userId: g.userId,
    wpm: g.wpm,
    accuracy: g.accuracy,
    createdAt: g.createdAt,
  }))

async function cleanup() {
  await prisma.classroom.deleteMany({ where: { id: { startsWith: prefix } } })
  await prisma.user.deleteMany({ where: { id: { startsWith: prefix } } })
}

async function studentSessions() {
  const res = await GET(new Request(`http://localhost/api/admin/classrooms/${classroomId}`), {
    params: Promise.resolve({ id: classroomId }),
  })
  expect(res.status).toBe(200)
  const { data } = (await res.json()) as {
    data: {
      students: {
        userId: string
        recentSessions: { wpm: number; accuracy: number; date: string }[]
      }[]
    }
  }
  return new Map(data.students.map((s) => [s.userId, s.recentSessions]))
}

beforeAll(async () => {
  const rows = await prisma.$queryRaw<{ schema: string; tz: string }[]>`
    select current_schema() as schema, current_setting('TimeZone') as tz`
  expect(rows[0].schema).toMatch(/^wt_[a-z0-9_]+$/)
  expect(rows[0].tz).toBe('Asia/Ho_Chi_Minh')
})

beforeEach(async () => {
  admin.id = uid('teacher')
  await prisma.user.createMany({
    data: ['teacher', 'busy', 'quiet', 'idle', 'outsider'].map((n) => ({ id: uid(n), name: n })),
  })
  await prisma.classroom.create({
    data: {
      id: classroomId,
      name: 'Class',
      teacherId: admin.id,
      members: { create: ['busy', 'quiet', 'idle'].map((n) => ({ userId: uid(n) })) },
    },
  })
  await prisma.gameSession.createMany({ data: [...busyGames, ...quietGames, ...outsiderGames] })
})

afterEach(cleanup)

afterAll(async () => {
  await prisma.$disconnect()
})

describe('integration: classroom recent sessions', () => {
  it('AC-01: a quiet student keeps all 5 older sessions next to a classmate with 500', async () => {
    const sessions = await studentSessions()
    expect(sessions.get(uid('quiet'))).toEqual(asResponse(newest(quietGames, 5)))
  })

  it('AC-02: a busy student gets exactly the 10 newest sessions, newest first', async () => {
    const sessions = await studentSessions()
    expect(sessions.get(uid('busy'))).toEqual(asResponse(newest(busyGames, 10)))
  })

  it('AC-03: reads at most 10 rows per listed student and nobody else', async () => {
    const { findRecentSessionsByUser, RECENT_SESSIONS_PER_STUDENT } = await loadQuery()
    expect(RECENT_SESSIONS_PER_STUDENT).toBe(10)
    const rows = await findRecentSessionsByUser([uid('quiet'), uid('idle'), uid('busy')])
    expect(rows).toHaveLength(15)
    expect(rows).toEqual([...asRows(newest(busyGames, 10)), ...asRows(newest(quietGames, 5))])
  })

  it('AC-03: perUser changes the cap for each student', async () => {
    const { findRecentSessionsByUser } = await loadQuery()
    const rows = await findRecentSessionsByUser([uid('busy'), uid('quiet')], 2)
    expect(rows).toEqual([...asRows(newest(busyGames, 2)), ...asRows(newest(quietGames, 2))])
  })

  it('AC-05: a student without games gets an empty list', async () => {
    const sessions = await studentSessions()
    expect(sessions.get(uid('idle'))).toEqual([])
  })
})
