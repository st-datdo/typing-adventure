import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({ findUnique: vi.fn(), update: vi.fn() }))

vi.mock('@typing-adventure/db', () => ({
  prisma: { wordPack: { findUnique: db.findUnique, update: db.update } },
}))
vi.mock('@/lib/admin-guard', () => ({
  requireAdmin: async () => ({ user: { id: 'admin' }, error: null }),
}))

const { PUT } = await import('../route')

const put = (body: unknown) =>
  PUT(
    new NextRequest('http://localhost/api/wordpacks/p1', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: 'p1' }) },
  )

beforeEach(() => {
  vi.resetAllMocks()
  db.findUnique.mockResolvedValue({ id: 'p1' })
  db.update.mockResolvedValue({ id: 'p1' })
})

describe('PUT /api/wordpacks/[id]', () => {
  it('AC-05 passes null description and category to the update', async () => {
    const res = await put({ name: 'Animals', description: null, category: null })
    expect(res.status).toBe(200)
    expect(db.update).toHaveBeenCalledWith({
      where: { id: 'p1' },
      data: { name: 'Animals', description: null, category: null },
    })
  })

  it('AC-05 leaves description and category out when they are not sent', async () => {
    const res = await put({ name: 'Animals' })
    expect(res.status).toBe(200)
    const { data } = db.update.mock.calls[0][0]
    expect(data).not.toHaveProperty('description')
    expect(data).not.toHaveProperty('category')
  })

  it('AC-05 still rejects a description that is too long', async () => {
    const res = await put({ description: 'a'.repeat(501) })
    expect(res.status).toBe(400)
    expect(db.update).not.toHaveBeenCalled()
  })
})
