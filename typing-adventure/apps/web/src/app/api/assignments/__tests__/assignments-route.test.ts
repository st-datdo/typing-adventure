import { beforeEach, describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({ findMany: vi.fn(), count: vi.fn() }))
const getSessionUser = vi.hoisted(() => vi.fn())

vi.mock('@typing-adventure/db', () => ({ prisma: { assignment: db } }))
vi.mock('@/lib/auth', () => ({ getSessionUser }))

import { GET } from '../route'

const load = (query = '') => GET(new Request(`http://localhost/api/assignments${query}`))

const CREATED = new Date('2026-12-20T00:00:00.000Z')
const WHERE = {
  classroom: { members: { some: { userId: 'kid' } } },
  gameMode: { in: ['classic', 'lesson', 'timeAttack', 'challenge'] },
}

beforeEach(() => {
  db.findMany.mockReset().mockResolvedValue([])
  db.count.mockReset().mockResolvedValue(0)
  getSessionUser.mockReset().mockResolvedValue({ id: 'kid' })
})

describe('GET /api/assignments', () => {
  it('AC-01 needs a session', async () => {
    getSessionUser.mockResolvedValue(null)
    expect((await load()).status).toBe(401)
    expect(db.findMany).not.toHaveBeenCalled()
    expect(db.count).not.toHaveBeenCalled()
  })

  it.each(['?page=0', '?page=x', '?page=1.5', '?limit=0', '?limit=101', '?limit=x'])(
    'AC-01 rejects %s',
    async (query) => {
      expect((await load(query)).status).toBe(400)
      expect(db.findMany).not.toHaveBeenCalled()
    },
  )

  it('AC-01 returns only the public fields', async () => {
    db.count.mockResolvedValue(1)
    db.findMany.mockResolvedValue([
      {
        id: 'a1',
        title: 'Home row',
        gameMode: 'lesson',
        level: 'hard',
        lessonIndex: 1,
        deadline: null,
        createdAt: CREATED,
        createdById: 'teacher',
        classroom: { name: '3A', inviteCode: 'secret', teacher: { email: 't@x.io' } },
      },
    ])
    const res = await load()
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      success: true,
      data: [
        {
          id: 'a1',
          title: 'Home row',
          gameMode: 'lesson',
          level: 'hard',
          lessonIndex: 1,
          deadline: null,
          createdAt: CREATED.toISOString(),
          classroomName: '3A',
        },
      ],
      meta: { total: 1, page: 1, limit: 20 },
    })
  })

  it('AC-01 filters by membership and pages newest first', async () => {
    await load('?page=3&limit=10')
    expect(db.count).toHaveBeenCalledWith({ where: WHERE })
    expect(db.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: WHERE,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: 20,
        take: 10,
      }),
    )
  })

  it('AC-01 hides database errors', async () => {
    db.findMany.mockRejectedValue(new Error('secret table'))
    const res = await load()
    expect(res.status).toBe(500)
    expect(JSON.stringify(await res.json())).not.toContain('secret')
  })
})
