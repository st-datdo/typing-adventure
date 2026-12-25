import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@typing-adventure/db'
import { GET as GET_DETAIL } from '@/app/api/admin/classrooms/[id]/route'
import { GET, POST } from '@/app/api/classrooms/join/[code]/route'

const auth = vi.hoisted(() => ({ user: null as { id: string; parentId: string | null } | null }))

vi.mock('@/lib/auth', () => ({ getSessionUser: async () => auth.user }))

const runId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const prefix = `it-cj-${runId}-`
const uid = (name: string) => `${prefix}${name}`
const context = () => ({ params: Promise.resolve({ code: uid('code') }) })

const signIn = (name: string, parent: string | null = null) => {
  auth.user = { id: uid(name), parentId: parent && uid(parent) }
}

const join = async (name: string) => {
  const res = await POST(
    new Request('http://localhost/api', {
      method: 'POST',
      body: JSON.stringify({ userId: uid(name) }),
    }),
    context(),
  )
  return { status: res.status, body: await res.json() }
}

const members = (name: string) =>
  prisma.classroomMember.count({ where: { classroomId: uid('class'), userId: uid(name) } })

const students = async () => {
  signIn('teacher')
  const res = await GET_DETAIL(new Request('http://localhost/api'), {
    params: Promise.resolve({ id: uid('class') }),
  })
  expect(res.status).toBe(200)
  return (await res.json()).data.students as {
    userId: string
    name: string | null
    email: string | null
  }[]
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
      { id: uid('parent'), name: 'Lan', email: `${uid('parent')}@x.io` },
      { id: uid('stranger') },
    ],
  })
  await prisma.user.createMany({
    data: [
      { id: uid('kid'), name: 'An', parentId: uid('parent') },
      { id: uid('kid2'), parentId: uid('parent') },
    ],
  })
  await prisma.classroom.create({
    data: {
      id: uid('class'),
      name: 'Class',
      inviteCode: uid('code'),
      teacherId: uid('teacher'),
    },
  })
})

afterEach(cleanup)

afterAll(async () => {
  await prisma.$disconnect()
})

describe('integration: join a classroom by invite link', () => {
  it('AC-02 joins once, and joining again changes nothing', async () => {
    signIn('parent')
    expect(await join('parent')).toEqual({
      status: 200,
      body: { success: true, data: { joined: true, alreadyMember: false } },
    })
    expect((await join('parent')).body.data).toEqual({ joined: true, alreadyMember: true })
    expect(await members('parent')).toBe(1)
    expect((await students()).map((s) => s.userId)).toEqual([uid('parent')])
  })

  it('AC-02 two requests at the same time make one member', async () => {
    signIn('parent')
    const results = await Promise.all([join('kid'), join('kid')])
    expect(results.map((r) => r.status)).toEqual([200, 200])
    expect(results.map((r) => r.body.data.alreadyMember).sort()).toEqual([false, true])
    expect(await members('kid')).toBe(1)
  })

  it('AC-03 a child without email joins alone or through the parent', async () => {
    signIn('kid', 'parent')
    expect((await join('kid')).status).toBe(200)
    signIn('parent')
    expect((await join('kid2')).status).toBe(200)
    const list = await students()
    expect(list).toHaveLength(2)
    expect(list).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ userId: uid('kid'), name: 'An', email: null }),
        expect.objectContaining({ userId: uid('kid2'), name: null, email: null }),
      ]),
    )
  })

  it('AC-01 lists the family and marks who already joined', async () => {
    signIn('parent')
    await join('kid')
    const res = await GET(new Request('http://localhost/api'), context())
    const { data } = await res.json()
    expect(data.name).toBe('Class')
    expect(data.profiles[0]).toMatchObject({ id: uid('parent'), joined: false })
    expect(data.profiles).toHaveLength(3)
    expect(data.profiles).toEqual(
      expect.arrayContaining([
        { id: uid('kid'), name: 'An', avatar: '🧒', joined: true },
        { id: uid('kid2'), name: null, avatar: '🧒', joined: false },
      ]),
    )
  })

  it('AC-06 nobody adds the child of another family or a sibling', async () => {
    signIn('stranger')
    expect((await join('kid')).status).toBe(403)
    signIn('kid', 'parent')
    expect((await join('kid2')).status).toBe(403)
    expect(await prisma.classroomMember.count({ where: { classroomId: uid('class') } })).toBe(0)
  })
})
