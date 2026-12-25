import { beforeEach, describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({
  role: 'ADMIN',
  updateMany: vi.fn(),
}))
const getSessionUser = vi.hoisted(() => vi.fn())

vi.mock('@typing-adventure/db', () => ({
  prisma: {
    user: { findUnique: async () => ({ id: 'teacher', role: db.role }) },
    classroom: { updateMany: db.updateMany },
  },
}))
vi.mock('@/lib/auth', () => ({ getSessionUser }))

import { PATCH } from '../route'

const patch = (body: string) =>
  PATCH(new Request('http://localhost/api/admin/classrooms/c1', { method: 'PATCH', body }), {
    params: Promise.resolve({ id: 'c1' }),
  })

beforeEach(() => {
  db.role = 'ADMIN'
  db.updateMany.mockReset().mockResolvedValue({ count: 1 })
  getSessionUser.mockReset().mockResolvedValue({ id: 'teacher' })
})

describe('PATCH /api/admin/classrooms/[id]', () => {
  it.each([0, 85, 100])('AC-02 saves %i', async (minAccuracy) => {
    const res = await patch(JSON.stringify({ minAccuracy }))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ success: true, data: { minAccuracy } })
    expect(db.updateMany.mock.calls).toEqual([
      [{ where: { id: 'c1', teacherId: 'teacher' }, data: { minAccuracy } }],
    ])
  })

  it.each([
    ['-1', '{"minAccuracy":-1}'],
    ['101', '{"minAccuracy":101}'],
    ['a fraction', '{"minAccuracy":85.5}'],
    ['a string', '{"minAccuracy":"85"}'],
    ['null', '{"minAccuracy":null}'],
    ['a missing value', '{}'],
    ['broken JSON', '{"minAccuracy":'],
    ['an empty body', ''],
  ])('AC-02 rejects %s with 400 and writes nothing', async (_name, body) => {
    const res = await patch(body)
    expect(res.status).toBe(400)
    expect((await res.json()).success).toBe(false)
    expect(db.updateMany).not.toHaveBeenCalled()
  })

  it('AC-03 needs a session', async () => {
    getSessionUser.mockResolvedValue(null)
    expect((await patch('{"minAccuracy":85}')).status).toBe(401)
    expect(db.updateMany).not.toHaveBeenCalled()
  })

  it('AC-03 refuses a normal user', async () => {
    db.role = 'USER'
    expect((await patch('{"minAccuracy":85}')).status).toBe(403)
    expect(db.updateMany).not.toHaveBeenCalled()
  })

  it('AC-03 answers 404 when the classroom is not theirs', async () => {
    db.updateMany.mockResolvedValue({ count: 0 })
    expect((await patch('{"minAccuracy":85}')).status).toBe(404)
  })

  it('hides database errors', async () => {
    db.updateMany.mockRejectedValue(new Error('secret table'))
    const res = await patch('{"minAccuracy":85}')
    expect(res.status).toBe(500)
    expect(JSON.stringify(await res.json())).not.toContain('secret')
  })
})
