import { beforeEach, describe, expect, it, vi } from 'vitest'

const findMany = vi.hoisted(() => vi.fn())
const getSessionUser = vi.hoisted(() => vi.fn())

vi.mock('@typing-adventure/db', () => ({ prisma: { classroom: { findMany } } }))
vi.mock('@/lib/auth', () => ({ getSessionUser }))

import { GET } from '../route'

beforeEach(() => {
  findMany.mockReset().mockResolvedValue([])
  getSessionUser.mockReset().mockResolvedValue({ id: 'kid' })
})

describe('GET /api/users/me/accuracy-goal', () => {
  it('AC-03 needs a session', async () => {
    getSessionUser.mockResolvedValue(null)
    expect((await GET()).status).toBe(401)
    expect(findMany).not.toHaveBeenCalled()
  })

  it('AC-03 returns only the highest goal of the classrooms the kid is in', async () => {
    findMany.mockResolvedValue([{ minAccuracy: 80 }, { minAccuracy: 90 }, { minAccuracy: 0 }])
    const res = await GET()
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ success: true, data: { minAccuracy: 90 } })
    expect(findMany.mock.calls).toEqual([
      [{ where: { members: { some: { userId: 'kid' } } }, select: { minAccuracy: true } }],
    ])
  })

  it('AC-03 returns 0 outside any classroom', async () => {
    expect((await (await GET()).json()).data).toEqual({ minAccuracy: 0 })
  })

  it('hides database errors', async () => {
    findMany.mockRejectedValue(new Error('secret table'))
    const res = await GET()
    expect(res.status).toBe(500)
    expect(JSON.stringify(await res.json())).not.toContain('secret')
  })
})
