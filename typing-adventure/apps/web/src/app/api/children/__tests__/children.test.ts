import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CHILD_AVATARS, MAX_CHILDREN } from '@/lib/child-profile'

type SessionUser = { id: string; parentId: string | null } | null

const getSessionUser = vi.fn(async (): Promise<SessionUser> => ({ id: 'parent1', parentId: null }))

const rows = [
  { id: 'kid1', name: 'Bi', avatar: '🐼' },
  { id: 'kid2', name: 'Na', avatar: '🦊' },
]

function pick(row: Record<string, unknown>, select?: Record<string, boolean>) {
  if (!select) return row
  return Object.fromEntries(
    Object.keys(select)
      .filter((k) => select[k])
      .map((k) => [k, row[k]]),
  )
}

const findMany = vi.fn<(args: unknown) => Promise<typeof rows>>(async () => rows)
const count = vi.fn<(args: unknown) => Promise<number>>(async () => 2)
const create = vi.fn(
  async (args: { data: Record<string, unknown>; select?: Record<string, boolean> }) =>
    pick({ id: 'kid3', createdAt: new Date(0), ...args.data }, args.select),
)
const hash = vi.fn(async (value: string) => `hashed:${value}`)

vi.mock('@typing-adventure/db', () => ({
  prisma: {
    user: {
      findMany: (args: unknown) => findMany(args),
      count: (args: unknown) => count(args),
      create: (args: never) => create(args),
    },
  },
  Prisma: {},
}))

vi.mock('bcryptjs', () => ({
  default: { hash: (v: string) => hash(v), compare: vi.fn() },
  hash: (v: string) => hash(v),
}))

vi.mock('@/lib/auth', () => ({ getSessionUser: () => getSessionUser() }))

type Route = typeof import('../route')
let route: Route

const AVATAR = CHILD_AVATARS[0]

function post(body: unknown) {
  return new NextRequest('http://localhost/api/children', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

beforeEach(async () => {
  vi.resetModules()
  findMany.mockClear()
  count.mockClear()
  create.mockClear()
  hash.mockClear()
  count.mockImplementation(async () => 2)
  getSessionUser.mockImplementation(async () => ({ id: 'parent1', parentId: null }))
  route = await import('../route')
})

describe('GET /api/children', () => {
  it('CP-04 returns 401 for a guest', async () => {
    getSessionUser.mockImplementation(async () => null)
    const res = await route.GET()
    expect(res.status).toBe(401)
    expect(findMany).not.toHaveBeenCalled()
  })

  it('CP-04 a parent gets their own children with id, name, avatar ordered by createdAt asc', async () => {
    const res = await route.GET()
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(body.data).toEqual(rows)
    const args = findMany.mock.calls[0][0] as {
      where: Record<string, unknown>
      select: Record<string, boolean>
      orderBy: unknown
    }
    expect(args.where).toEqual({ parentId: 'parent1' })
    expect(args.select).toEqual({ id: true, name: true, avatar: true })
    expect(args.orderBy).toEqual({ createdAt: 'asc' })
  })

  it('CP-04 a child session gets the siblings of its household', async () => {
    getSessionUser.mockImplementation(async () => ({ id: 'kid1', parentId: 'parent1' }))
    const res = await route.GET()
    expect(res.status).toBe(200)
    const args = findMany.mock.calls[0][0] as { where: Record<string, unknown> }
    expect(args.where).toEqual({ parentId: 'parent1' })
  })
})

describe('POST /api/children', () => {
  it('CP-05 a parent creates a child with a hashed PIN, no email and a records row', async () => {
    const res = await route.POST(post({ name: 'Bo', avatar: AVATAR, pin: '0427' }))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body).toEqual({ success: true, data: { id: 'kid3', name: 'Bo', avatar: AVATAR } })
    expect(body.data).not.toHaveProperty('pinHash')

    expect(create).toHaveBeenCalledTimes(1)
    const data = create.mock.calls[0][0].data
    expect(data.parentId).toBe('parent1')
    expect(data.email ?? null).toBeNull()
    expect(data.name).toBe('Bo')
    expect(data.avatar).toBe(AVATAR)
    expect(data.pinHash).toBe('hashed:0427')
    expect(data.pinHash).not.toBe('0427')
    expect(data.records).toEqual({ create: {} })
    expect(hash.mock.calls[0][0]).toBe('0427')
  })

  it('CP-05 returns 401 for a guest', async () => {
    getSessionUser.mockImplementation(async () => null)
    const res = await route.POST(post({ name: 'Bo', avatar: AVATAR, pin: '0427' }))
    expect(res.status).toBe(401)
    expect(create).not.toHaveBeenCalled()
  })

  it('CP-05 returns 403 for a child session', async () => {
    getSessionUser.mockImplementation(async () => ({ id: 'kid1', parentId: 'parent1' }))
    const res = await route.POST(post({ name: 'Bo', avatar: AVATAR, pin: '0427' }))
    expect(res.status).toBe(403)
    expect(create).not.toHaveBeenCalled()
  })

  it('CP-05 returns 400 for an invalid body', async () => {
    const bad = [
      { name: '', avatar: AVATAR, pin: '0427' },
      { name: 'x'.repeat(31), avatar: AVATAR, pin: '0427' },
      { name: 'Bo', avatar: 'not-an-avatar', pin: '0427' },
      { name: 'Bo', avatar: AVATAR, pin: '0429' },
      { name: 'Bo', avatar: AVATAR, pin: '042' },
      { name: 'Bo', avatar: AVATAR },
    ]
    for (const body of bad) {
      const res = await route.POST(post(body))
      expect(res.status, JSON.stringify(body)).toBe(400)
    }
    expect(create).not.toHaveBeenCalled()
  })

  it('CP-05 returns 409 when the parent already has MAX_CHILDREN (6) children', async () => {
    expect(MAX_CHILDREN).toBe(6)
    count.mockImplementation(async () => 6)
    const res = await route.POST(post({ name: 'Bo', avatar: AVATAR, pin: '0427' }))
    expect(res.status).toBe(409)
    expect(create).not.toHaveBeenCalled()
    const args = count.mock.calls[0][0] as { where: Record<string, unknown> }
    expect(args.where).toEqual({ parentId: 'parent1' })
  })
})
