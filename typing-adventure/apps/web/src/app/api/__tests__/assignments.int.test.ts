import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@typing-adventure/db'
import { GET } from '@/app/api/assignments/route'

const auth = vi.hoisted(() => ({ userId: null as string | null }))

vi.mock('@/lib/auth', () => ({
  getSessionUser: async () => (auth.userId ? { id: auth.userId } : null),
}))

const MIGRATION = fileURLToPath(
  new URL(
    '../../../../../../packages/db/prisma/migrations/20261225140000_assignment_lesson_index/migration.sql',
    import.meta.url,
  ),
)

const runId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const prefix = `it-as-${runId}-`
const uid = (name: string) => `${prefix}${name}`

const load = async (query = '') => {
  const res = await GET(new Request(`http://localhost/api/assignments${query}`))
  expect(res.status).toBe(200)
  return res.json()
}

const assignment = (id: string, classroom: string, day: number, gameMode = 'classic') => ({
  id: uid(id),
  classroomId: uid(classroom),
  createdById: uid('teacher'),
  title: id,
  gameMode,
  level: 'easy',
  createdAt: new Date(Date.UTC(2026, 11, day)),
})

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
      { id: uid('teacher'), role: 'ADMIN', email: `${prefix}teacher@x.io` },
      { id: uid('kid') },
      { id: uid('outsider') },
    ],
  })
  await prisma.classroom.create({
    data: {
      id: uid('mine'),
      name: 'Mine',
      teacherId: uid('teacher'),
      members: { create: { userId: uid('kid') } },
    },
  })
  await prisma.classroom.create({
    data: { id: uid('other'), name: 'Other', teacherId: uid('teacher') },
  })
})

afterEach(cleanup)

afterAll(async () => {
  await prisma.$disconnect()
})

describe('integration: assignments', () => {
  it('AC-01 a student sees only the assignments of their classrooms', async () => {
    await prisma.assignment.createMany({
      data: [
        assignment('a1', 'mine', 1),
        assignment('a2', 'mine', 2),
        assignment('a3', 'mine', 3),
        assignment('b1', 'other', 4),
      ],
    })
    auth.userId = uid('kid')
    const first = await load('?limit=2')
    expect(first.data.map((a: { title: string }) => a.title)).toEqual(['a3', 'a2'])
    expect(first.meta).toEqual({ total: 3, page: 1, limit: 2 })
    const second = await load('?limit=2&page=2')
    expect(second.data.map((a: { title: string }) => a.title)).toEqual(['a1'])
    expect(second.meta).toEqual({ total: 3, page: 2, limit: 2 })

    const { inviteCode } = await prisma.classroom.findUniqueOrThrow({ where: { id: uid('mine') } })
    const text = JSON.stringify(first)
    expect(text).not.toContain(inviteCode)
    expect(text).not.toContain('@x.io')

    auth.userId = uid('outsider')
    expect((await load()).data).toEqual([])
  })

  it('AC-03 the migration converts old rows and keeps every one', async () => {
    await prisma.assignment.createMany({
      data: [
        assignment('words', 'mine', 1, 'words'),
        assignment('sentences', 'mine', 2, 'sentences'),
        assignment('lesson', 'mine', 3, 'lesson'),
        { ...assignment('picked', 'mine', 4, 'lesson'), lessonIndex: 4 },
        assignment('classic', 'mine', 5, 'classic'),
      ],
    })
    const read = (db: Pick<typeof prisma, 'assignment'>) =>
      db.assignment.findMany({
        where: { id: { startsWith: prefix } },
        orderBy: { createdAt: 'asc' },
        select: { title: true, gameMode: true, lessonIndex: true, updatedAt: true },
      })
    const updates = readFileSync(MIGRATION, 'utf8')
      .split(';')
      .map((sql) => sql.trim())
      .filter((sql) => sql.startsWith('UPDATE'))
    expect(updates).toHaveLength(2)

    const before = await read(prisma)
    const rollback = new Error('rollback')
    let after: typeof before = []
    await prisma
      .$transaction(async (tx) => {
        for (const sql of updates) await tx.$executeRawUnsafe(sql)
        after = await read(tx)
        throw rollback
      })
      .catch((e) => {
        if (e !== rollback) throw e
      })

    expect(after.map((a) => [a.title, a.gameMode, a.lessonIndex])).toEqual([
      ['words', 'classic', null],
      ['sentences', 'classic', null],
      ['lesson', 'lesson', 0],
      ['picked', 'lesson', 4],
      ['classic', 'classic', null],
    ])
    expect(after.map((a) => a.updatedAt)).toEqual(before.map((a) => a.updatedAt))
  })
})
