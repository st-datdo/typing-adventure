import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@typing-adventure/db'
import { GET } from '@/app/api/reports/progress/route'

const viewer = vi.hoisted(() => {
  const url = new URL(process.env.DATABASE_URL ?? '')
  const separator = url.search ? '&' : '?'
  process.env.DATABASE_URL = `${url.href}${separator}options=-c%20TimeZone%3DAsia/Ho_Chi_Minh`
  return { id: null as string | null, parentId: null as string | null }
})

vi.mock('@/lib/auth', () => ({
  getSessionUser: async () =>
    viewer.id && { id: viewer.id, email: null, name: null, parentId: viewer.parentId },
}))

const NOW = new Date('2099-06-14T23:00:00.000Z')
const runId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const prefix = `it-report-${runId}-`
const uid = (name: string) => `${prefix}${name}`

type Game = [user: string, at: string, wpm: number, accuracy: number]

const addGames = (games: Game[]) =>
  prisma.gameSession.createMany({
    data: games.map(([user, at, wpm, accuracy]) => ({
      userId: uid(user),
      gameMode: 'words',
      level: 'easy',
      wpm,
      cps: 1,
      accuracy,
      score: 1,
      stars: 1,
      timeSeconds: 60,
      wordCount: 10,
      createdAt: new Date(at),
    })),
  })

async function read(as: string | null, student?: string, days = 7) {
  viewer.id = as && uid(as)
  viewer.parentId = as === 'kidA' || as === 'kidB' ? uid('mom') : null
  const query = new URLSearchParams({ days: String(days) })
  if (student) query.set('student', uid(student))
  const res = await GET(new Request(`http://localhost/api/reports/progress?${query}`))
  const text = await res.text()
  return { status: res.status, text, body: JSON.parse(text) }
}

beforeAll(async () => {
  const rows = await prisma.$queryRaw<{ schema: string; tz: string }[]>`
    select current_schema() as schema, current_setting('TimeZone') as tz`
  expect(rows[0].schema).toMatch(/^wt_[a-z0-9_]+$/)
  expect(rows[0].tz).toBe('Asia/Ho_Chi_Minh')
})

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW })
  const user = (name: string, role: 'USER' | 'ADMIN' = 'USER') => ({
    id: uid(name),
    name,
    email: `${uid(name)}@mail.test`,
    role,
  })
  await prisma.user.createMany({
    data: [
      user('mom'),
      user('pupil'),
      user('teacher', 'ADMIN'),
      user('otherTeacher', 'ADMIN'),
      user('exTeacher'),
    ],
  })
  await prisma.user.createMany({
    data: ['kidA', 'kidB'].map((name) => ({ ...user(name), parentId: uid('mom') })),
  })
  for (const teacher of ['teacher', 'exTeacher']) {
    await prisma.classroom.create({
      data: {
        id: uid(`class-${teacher}`),
        name: 'Class',
        teacherId: uid(teacher),
        members: { create: [{ userId: uid(teacher === 'teacher' ? 'kidA' : 'pupil') }] },
      },
    })
  }
})

afterEach(async () => {
  vi.useRealTimers()
  await prisma.classroom.deleteMany({ where: { id: { startsWith: prefix } } })
  await prisma.user.deleteMany({ where: { id: { startsWith: prefix }, parentId: { not: null } } })
  await prisma.user.deleteMany({ where: { id: { startsWith: prefix } } })
})

afterAll(async () => {
  await prisma.$disconnect()
})

describe('integration: progress report', () => {
  it('AC-02: splits days at Vietnam midnight and ignores games outside both periods', async () => {
    await addGames([
      ['kidA', '2099-06-15T17:00:00.000Z', 200, 1],
      ['kidA', '2099-06-15T16:59:59.999Z', 30, 90],
      ['kidA', '2099-06-12T17:00:00.000Z', 20, 80],
      ['kidA', '2099-06-12T16:59:59.000Z', 21, 81],
      ['kidA', '2099-06-08T17:00:00.000Z', 40, 100],
      ['kidA', '2099-06-08T16:59:59.999Z', 10, 70],
      ['kidA', '2099-06-01T17:00:00.000Z', 11, 71],
      ['kidA', '2099-06-01T16:59:59.999Z', 200, 1],
      ['kidB', '2099-06-14T10:00:00.000Z', 200, 1],
    ])
    const { status, body } = await read('kidA')
    expect(status).toBe(200)
    expect(body.data.report).toEqual({
      days: 7,
      from: '2099-06-09',
      to: '2099-06-15',
      current: { games: 4, activeDays: 4, avgWpm: 28, avgAccuracy: 88 },
      previous: { games: 2, activeDays: 2, avgWpm: 11, avgAccuracy: 71 },
      delta: { games: 2, activeDays: 2, avgWpm: 17, avgAccuracy: 17 },
    })
  })

  it('AC-02: 30 days include their first day and compare with the 30 days before', async () => {
    await addGames([
      ['kidA', '2099-05-16T17:00:00.000Z', 30, 90],
      ['kidA', '2099-05-16T16:59:59.999Z', 20, 80],
      ['kidA', '2099-04-16T17:00:00.000Z', 20, 80],
      ['kidA', '2099-04-16T16:59:59.999Z', 200, 1],
    ])
    const { body } = await read('kidA', undefined, 30)
    expect(body.data.report).toMatchObject({
      from: '2099-05-17',
      to: '2099-06-15',
      current: { games: 1, avgWpm: 30 },
      previous: { games: 2, avgWpm: 20 },
    })
  })

  it('AC-03: a student without games gets nulls, not a broken average', async () => {
    const { body } = await read('kidA')
    expect(body.data.report).toMatchObject({
      current: { games: 0, activeDays: 0, avgWpm: null, avgAccuracy: null },
      delta: null,
    })
  })

  it.each([
    ['kidA', undefined, 'kidA'],
    ['kidA', 'kidA', 'kidA'],
    ['mom', 'kidA', 'kidA'],
    ['mom', 'kidB', 'kidB'],
    ['teacher', 'kidA', 'kidA'],
    ['teacher', undefined, 'teacher'],
  ])('AC-04: %s asking for %s sees %s, without an email', async (as, student, shown) => {
    const { status, text, body } = await read(as, student)
    expect(status).toBe(200)
    expect(body.data.student).toEqual({ id: uid(shown), name: shown, avatar: '🧒' })
    expect(text).not.toMatch(/email|@mail\.test/)
  })

  it.each([
    ['kidA', 'kidB'],
    ['kidA', 'mom'],
    ['pupil', 'kidA'],
    ['mom', 'pupil'],
    ['teacher', 'kidB'],
    ['otherTeacher', 'kidA'],
    ['exTeacher', 'pupil'],
    ['mom', 'missing'],
    ['teacher', 'missing'],
  ])('AC-04: %s asking for %s gets the same 404', async (as, student) => {
    const { status, body } = await read(as, student)
    expect(status).toBe(404)
    expect(body).toEqual({ success: false, error: 'Student not found' })
  })

  it('AC-04: a guest gets 401', async () => {
    expect((await read(null, 'kidA')).status).toBe(401)
  })
})
