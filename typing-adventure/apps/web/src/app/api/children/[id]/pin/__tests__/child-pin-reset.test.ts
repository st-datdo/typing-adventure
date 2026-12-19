import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

type SessionUser = { id: string; parentId: string | null } | null

interface Row {
  id: string
  parentId: string | null
  passwordHash: string | null
}

const getSessionUser = vi.fn(async (): Promise<SessionUser> => ({ id: 'parent1', parentId: null }))

let users: Record<string, Row>

function pick(row: Row, select?: Record<string, boolean>) {
  if (!select) return row
  return Object.fromEntries(
    Object.keys(select)
      .filter((k) => select[k])
      .map((k) => [k, row[k as keyof Row]]),
  )
}

const findUnique = vi.fn(
  async (args: { where: { id: string }; select?: Record<string, boolean> }) => {
    const row = users[args.where.id]
    return row ? pick(row, args.select) : null
  },
)
const update = vi.fn(async (args: { where: { id: string }; data: Record<string, unknown> }) => ({
  id: args.where.id,
}))
const hash = vi.fn(async (value: string) => `hashed:${value}`)
const compare = vi.fn(async (value: string, hashed: string) => hashed === `pw:${value}`)

vi.mock('@typing-adventure/db', () => ({
  prisma: {
    user: {
      findUnique: (args: never) => findUnique(args),
      findFirst: vi.fn(),
      update: (args: never) => update(args),
    },
  },
  Prisma: {},
}))

vi.mock('bcryptjs', () => ({
  default: {
    hash: (v: string) => hash(v),
    compare: (a: string, b: string) => compare(a, b),
  },
  hash: (v: string) => hash(v),
  compare: (a: string, b: string) => compare(a, b),
}))

vi.mock('@/lib/auth', () => ({ getSessionUser: () => getSessionUser() }))

type Route = typeof import('../route')
let route: Route

function put(id: string, body: unknown) {
  const req = new NextRequest(`http://localhost/api/children/${id}/pin`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  return route.PUT(req, { params: Promise.resolve({ id }) })
}

beforeEach(async () => {
  vi.resetModules()
  users = {
    parent1: { id: 'parent1', parentId: null, passwordHash: 'pw:secret' },
    parent2: { id: 'parent2', parentId: null, passwordHash: null },
    kid1: { id: 'kid1', parentId: 'parent1', passwordHash: null },
    kid9: { id: 'kid9', parentId: 'parent2', passwordHash: null },
  }
  findUnique.mockClear()
  update.mockClear()
  hash.mockClear()
  compare.mockClear()
  getSessionUser.mockImplementation(async () => ({ id: 'parent1', parentId: null }))
  route = await import('../route')
})

describe('PUT /api/children/[id]/pin', () => {
  it('CP-06 the parent with the right password resets the PIN and clears the lock', async () => {
    const res = await put('kid1', { pin: '1234', password: 'secret' })
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body).toEqual({ success: true, data: { id: 'kid1' } })
    expect(update).toHaveBeenCalledTimes(1)
    expect(update.mock.calls[0][0].where).toEqual({ id: 'kid1' })
    expect(update.mock.calls[0][0].data).toEqual({
      pinHash: 'hashed:1234',
      pinFailCount: 0,
      pinLockedUntil: null,
    })
  })

  it('CP-06 a wrong or missing parent password returns 403 and does not update', async () => {
    for (const body of [
      { pin: '1234', password: 'nope' },
      { pin: '1234' },
      { pin: '1234', password: '' },
    ]) {
      const res = await put('kid1', body)
      expect(res.status, JSON.stringify(body)).toBe(403)
    }
    expect(update).not.toHaveBeenCalled()
  })

  it('CP-06 a parent without a password (OAuth only) can reset with the session alone', async () => {
    getSessionUser.mockImplementation(async () => ({ id: 'parent2', parentId: null }))
    const res = await put('kid9', { pin: '8765' })
    expect(res.status).toBe(200)
    expect(update.mock.calls[0][0].data).toEqual({
      pinHash: 'hashed:8765',
      pinFailCount: 0,
      pinLockedUntil: null,
    })
  })

  it('CP-06 a profile that is not the parent’s child returns 404', async () => {
    for (const id of ['kid9', 'parent2', 'missing']) {
      const res = await put(id, { pin: '1234', password: 'secret' })
      expect(res.status, id).toBe(404)
    }
    expect(update).not.toHaveBeenCalled()
  })

  it('CP-06 a child session returns 403', async () => {
    getSessionUser.mockImplementation(async () => ({ id: 'kid1', parentId: 'parent1' }))
    const res = await put('kid1', { pin: '1234', password: 'secret' })
    expect(res.status).toBe(403)
    expect(update).not.toHaveBeenCalled()
  })

  it('CP-06 an invalid PIN returns 400', async () => {
    for (const pin of ['123', '12345', '1239', 1234]) {
      const res = await put('kid1', { pin, password: 'secret' })
      expect(res.status, String(pin)).toBe(400)
    }
    expect(update).not.toHaveBeenCalled()
  })

  it('CP-06 a guest gets 401', async () => {
    getSessionUser.mockImplementation(async () => null)
    const res = await put('kid1', { pin: '1234', password: 'secret' })
    expect(res.status).toBe(401)
    expect(update).not.toHaveBeenCalled()
  })
})
