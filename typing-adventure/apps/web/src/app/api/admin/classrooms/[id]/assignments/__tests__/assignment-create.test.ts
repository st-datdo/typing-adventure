import { beforeEach, describe, expect, it, vi } from 'vitest'
import { LESSONS } from '@typing-adventure/game-engine'

const db = vi.hoisted(() => ({ findFirst: vi.fn(), create: vi.fn() }))

vi.mock('@typing-adventure/db', () => ({
  prisma: { classroom: { findFirst: db.findFirst }, assignment: { create: db.create } },
}))

vi.mock('@/lib/admin-guard', () => ({
  requireAdmin: async () => ({ user: { id: 'teacher', role: 'ADMIN' }, error: null }),
}))

const { POST } = await import('../route')

const send = (body: string) =>
  POST(new Request('http://localhost/api', { method: 'POST', body }), {
    params: Promise.resolve({ id: 'c1' }),
  })

const post = (body: Record<string, unknown>) =>
  send(JSON.stringify({ title: 'Homework', level: 'easy', ...body }))

beforeEach(() => {
  db.findFirst.mockReset().mockResolvedValue({ id: 'c1' })
  db.create.mockReset().mockImplementation(async ({ data }) => ({ id: 'a1', ...data }))
})

describe('POST /api/admin/classrooms/[id]/assignments', () => {
  it.each(['classic', 'timeAttack', 'challenge'])(
    'AC-02 stores %s without a lesson',
    async (gameMode) => {
      const res = await post({ gameMode, lessonIndex: 3 })
      expect(res.status).toBe(200)
      expect((await res.json()).data.lessonIndex).toBeNull()
      expect(db.create.mock.calls[0][0].data).toMatchObject({ gameMode, lessonIndex: null })
    },
  )

  it.each(['words', 'sentences', 'toString', undefined])('AC-02 rejects mode %s', async (mode) => {
    expect((await post({ gameMode: mode })).status).toBe(400)
    expect(db.create).not.toHaveBeenCalled()
  })

  it.each([undefined, null, -1, LESSONS.length, 1.5, '1'])(
    'AC-02 rejects a lesson with index %s',
    async (lessonIndex) => {
      expect((await post({ gameMode: 'lesson', lessonIndex })).status).toBe(400)
      expect(db.create).not.toHaveBeenCalled()
    },
  )

  it.each([0, LESSONS.length - 1])('AC-02 stores lesson %i', async (lessonIndex) => {
    const res = await post({ gameMode: 'lesson', level: 'hard', lessonIndex })
    expect(res.status).toBe(200)
    expect((await res.json()).data).toMatchObject({ gameMode: 'lesson', lessonIndex })
    expect(db.create.mock.calls[0][0].data).toMatchObject({
      classroomId: 'c1',
      createdById: 'teacher',
      gameMode: 'lesson',
      level: 'hard',
      lessonIndex,
    })
  })

  it('AC-02 keeps the title and deadline rules', async () => {
    expect((await post({ gameMode: 'classic', title: '' })).status).toBe(400)
    expect((await post({ gameMode: 'classic', deadline: 'soon' })).status).toBe(400)
    expect((await post({ gameMode: 'classic', deadline: '2026-12-25' })).status).toBe(200)
    expect(db.create.mock.calls[0][0].data.deadline).toEqual(new Date('2026-12-25'))
  })

  it('AC-02 rejects a body that is not JSON', async () => {
    expect((await send('{')).status).toBe(400)
    expect(db.create).not.toHaveBeenCalled()
  })

  it('answers 404 for a classroom of another teacher', async () => {
    db.findFirst.mockResolvedValue(null)
    expect((await post({ gameMode: 'classic' })).status).toBe(404)
    expect(db.create).not.toHaveBeenCalled()
  })
})
