import { beforeEach, describe, expect, it, vi } from 'vitest'

const { getSessionUser, findUnique } = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  findUnique: vi.fn(),
}))

vi.mock('@/lib/auth', () => ({ getSessionUser }))
vi.mock('@typing-adventure/db', () => ({ prisma: { user: { findUnique } } }))

import { requireAdmin } from '../admin-guard'

describe('AC-07: requireAdmin', () => {
  beforeEach(() => {
    getSessionUser.mockReset().mockResolvedValue({ id: 'u1', parentId: null })
    findUnique.mockReset()
  })

  it('returns 401 without a session and does not query the user', async () => {
    getSessionUser.mockResolvedValue(null)
    const { user, error } = await requireAdmin()
    expect(user).toBeNull()
    expect(error?.status).toBe(401)
    expect(findUnique).not.toHaveBeenCalled()
  })

  it.each([
    ['role USER', { id: 'u1', role: 'USER' }],
    ['a missing user', null],
  ])('returns 403 for %s', async (_name, row) => {
    findUnique.mockResolvedValue(row)
    const { user, error } = await requireAdmin()
    expect(user).toBeNull()
    expect(error?.status).toBe(403)
  })

  it('returns the user without an error for role ADMIN', async () => {
    const row = { id: 'u1', role: 'ADMIN' }
    findUnique.mockResolvedValue(row)
    expect(await requireAdmin()).toEqual({ user: row, error: null })
    expect(findUnique.mock.calls[0][0].where).toEqual({ id: 'u1' })
  })
})
