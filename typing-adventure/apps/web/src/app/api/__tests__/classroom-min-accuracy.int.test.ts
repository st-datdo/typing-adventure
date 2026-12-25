import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@typing-adventure/db'
import { GET, PATCH } from '@/app/api/admin/classrooms/[id]/route'
import { GET as GET_GOAL } from '@/app/api/users/me/accuracy-goal/route'

const auth = vi.hoisted(() => ({ userId: null as string | null }))

vi.mock('@/lib/auth', () => ({
  getSessionUser: async () => (auth.userId ? { id: auth.userId } : null),
}))

const runId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const prefix = `it-ma-${runId}-`
const uid = (name: string) => `${prefix}${name}`
const context = () => ({ params: Promise.resolve({ id: uid('class') }) })
const request = (init?: RequestInit) => new Request('http://localhost/api', init)

const patch = (minAccuracy: unknown) =>
  PATCH(request({ method: 'PATCH', body: JSON.stringify({ minAccuracy }) }), context())

const stored = async () =>
  (await prisma.classroom.findUniqueOrThrow({ where: { id: uid('class') } })).minAccuracy

async function goalOf(name: string) {
  auth.userId = uid(name)
  const res = await GET_GOAL()
  expect(res.status).toBe(200)
  return (await res.json()).data
}

const cleanup = async () => {
  await prisma.classroom.deleteMany({ where: { id: { startsWith: prefix } } })
  await prisma.user.deleteMany({ where: { id: { startsWith: prefix } } })
}

beforeAll(async () => {
  const rows = await prisma.$queryRaw<{ schema: string }[]>`select current_schema() as schema`
  expect(rows[0].schema).toMatch(/^wt_[a-z0-9_]+$/)
})

beforeEach(async () => {
  await prisma.user.createMany({
    data: [
      { id: uid('teacher'), role: 'ADMIN' },
      { id: uid('other'), role: 'ADMIN' },
      { id: uid('kid') },
      { id: uid('outsider') },
    ],
  })
  await prisma.classroom.create({
    data: {
      id: uid('class'),
      name: 'Class',
      teacherId: uid('teacher'),
      members: { create: { userId: uid('kid') } },
    },
  })
  auth.userId = uid('teacher')
})

afterEach(cleanup)

afterAll(async () => {
  await prisma.$disconnect()
})

describe('integration: classroom minimum accuracy', () => {
  it('AC-02 defaults to 0 and GET returns what PATCH saved', async () => {
    const read = async () => (await (await GET(request(), context())).json()).data.minAccuracy
    expect(await read()).toBe(0)
    expect((await patch(85)).status).toBe(200)
    expect(await read()).toBe(85)
  })

  it('AC-02 an invalid value leaves the stored one alone', async () => {
    await patch(85)
    expect((await patch(101)).status).toBe(400)
    expect(await stored()).toBe(85)
  })

  it('AC-03 only the owner changes it', async () => {
    await patch(70)
    for (const [who, status] of [
      [null, 401],
      [uid('kid'), 403],
      [uid('other'), 404],
    ] as const) {
      auth.userId = who
      expect((await patch(95)).status).toBe(status)
      expect(await stored()).toBe(70)
    }
  })

  it('AC-03 a member reads the highest goal, an outsider reads 0', async () => {
    await patch(80)
    await prisma.classroom.create({
      data: {
        id: uid('class2'),
        name: 'Second',
        teacherId: uid('other'),
        minAccuracy: 90,
        members: { create: { userId: uid('kid') } },
      },
    })
    expect(await goalOf('kid')).toEqual({ minAccuracy: 90 })
    expect(await goalOf('outsider')).toEqual({ minAccuracy: 0 })
  })
})
