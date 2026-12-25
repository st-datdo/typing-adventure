import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({ findMany: vi.fn(), count: vi.fn(), queryRaw: vi.fn() }))

vi.mock('@typing-adventure/db', async (importOriginal) => ({
  Prisma: (await importOriginal<typeof import('@typing-adventure/db')>()).Prisma,
  prisma: {
    wordPack: { findMany: db.findMany, count: db.count },
    $queryRaw: db.queryRaw,
  },
}))
vi.mock('@/lib/auth', () => ({ getSessionUser: async () => null }))
vi.mock('@/lib/admin-guard', () => ({ requireAdmin: async () => ({ user: null, error: null }) }))

const { GET } = await import('../route')

const get = async (query: string) => {
  const res = await GET(new NextRequest(`http://localhost/api/wordpacks${query}`))
  return { status: res.status, body: await res.json() }
}

const row = (id: string) => ({
  id,
  name: `Pack ${id}`,
  level: 'easy',
  category: null,
  isDefault: false,
})

beforeEach(() => {
  vi.resetAllMocks()
  db.count.mockResolvedValue(0)
  db.findMany.mockResolvedValue([])
})

describe('GET /api/wordpacks?view=summary', () => {
  it('AC-03 returns counts from the database in findMany order, without words', async () => {
    db.findMany.mockResolvedValue([row('b'), row('a'), row('c')])
    db.count.mockResolvedValue(43)
    db.queryRaw.mockResolvedValue([
      { id: 'a', wordCount: 7 },
      { id: 'b', wordCount: 500 },
    ])

    const { status, body } = await get('?view=summary&level=easy&page=3&limit=20')

    expect(status).toBe(200)
    expect(body).toEqual({
      success: true,
      data: [
        { ...row('b'), wordCount: 500 },
        { ...row('a'), wordCount: 7 },
        { ...row('c'), wordCount: 0 },
      ],
      meta: { total: 43, page: 3, limit: 20 },
    })
    const args = db.findMany.mock.calls[0][0]
    expect(args.select).toEqual({
      id: true,
      name: true,
      level: true,
      category: true,
      isDefault: true,
    })
    expect(args).toMatchObject({
      where: { level: 'easy' },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
      skip: 40,
      take: 20,
    })
    expect(db.queryRaw).toHaveBeenCalledTimes(1)
    expect(db.queryRaw.mock.calls[0][1].values).toEqual(['b', 'a', 'c'])
  })

  it('AC-03 skips the count query when no pack matches', async () => {
    const { body } = await get('?view=summary')
    expect(body).toEqual({ success: true, data: [], meta: { total: 0, page: 1, limit: 50 } })
    expect(db.queryRaw).not.toHaveBeenCalled()
  })

  it('AC-03 rejects an unknown view', async () => {
    const { status, body } = await get('?view=tiny')
    expect(status).toBe(400)
    expect(body.success).toBe(false)
    expect(db.findMany).not.toHaveBeenCalled()
  })

  it('AC-03 hides database errors', async () => {
    db.findMany.mockResolvedValue([row('a')])
    db.queryRaw.mockRejectedValue(new Error('secret detail'))
    const { status, body } = await get('?view=summary')
    expect(status).toBe(500)
    expect(body).toEqual({ success: false, error: 'Failed to fetch word packs' })
  })
})

describe('GET /api/wordpacks without view', () => {
  it('AC-07 still returns words and their count', async () => {
    const full = {
      ...row('a'),
      description: null,
      language: 'en',
      createdAt: '2026-12-25T00:00:00.000Z',
      words: ['sun', 'moon', 'star'],
    }
    db.findMany.mockResolvedValue([full])
    db.count.mockResolvedValue(1)

    const { body } = await get('?page=1&limit=20')

    expect(body).toEqual({
      success: true,
      data: [{ ...full, wordCount: 3 }],
      meta: { total: 1, page: 1, limit: 20 },
    })
    expect(db.findMany.mock.calls[0][0].select.words).toBe(true)
    expect(db.queryRaw).not.toHaveBeenCalled()
  })
})
