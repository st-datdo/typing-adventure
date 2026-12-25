import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Row = Record<string, unknown>
type Select = Record<string, boolean>
interface FindManyArgs {
  where: { initiatorId?: string; receiverId?: string; status?: string }
  include: Record<string, { select?: Select } | true>
}

const db = vi.hoisted(() => ({
  viewer: null as { id: string; email: string; name: string } | null,
  findMany: vi.fn(),
  findFirst: vi.fn(),
  create: vi.fn(),
  findUser: vi.fn(),
}))

vi.mock('@typing-adventure/db', () => ({
  prisma: {
    friendship: { findMany: db.findMany, findFirst: db.findFirst, create: db.create },
    user: { findUnique: db.findUser },
  },
}))

vi.mock('@/lib/auth', () => ({ getSessionUser: async () => db.viewer }))

const { POST } = await import('../route')
const { GET } = await import('../requests/route')

const USERS: Record<string, Row> = {
  me: { id: 'me', name: 'Bin', avatar: '🐯', email: 'bin@secret.io' },
  an: { id: 'an', name: 'An', avatar: '🦊', email: 'an@secret.io' },
  hoa: { id: 'hoa', name: null, avatar: '🐼', email: 'hoa@secret.io' },
}
const CREATED = '2026-01-01T00:00:00.000Z'
const FRIENDSHIPS = [
  {
    id: 'r1',
    initiatorId: 'an',
    receiverId: 'me',
    status: 'PENDING',
    createdAt: new Date(CREATED),
  },
  {
    id: 's1',
    initiatorId: 'me',
    receiverId: 'hoa',
    status: 'PENDING',
    createdAt: new Date(CREATED),
  },
]

const pick = (user: Row, select?: Select) =>
  select ? Object.fromEntries(Object.entries(user).filter(([key]) => select[key])) : user

const findFriendships = async ({ where, include }: FindManyArgs) =>
  FRIENDSHIPS.filter((f) =>
    Object.entries(where).every(([key, value]) => f[key as keyof typeof f] === value),
  ).map((f) => {
    const row: Row = { ...f }
    for (const side of ['initiator', 'receiver'] as const) {
      const wanted = include[side]
      if (!wanted) continue
      row[side] = pick(USERS[f[`${side}Id`]], wanted === true ? undefined : wanted.select)
    }
    return row
  })

const getRequests = () => GET(new NextRequest('http://localhost/api/friends/requests'))
const addFriend = (body: unknown) =>
  POST(
    new NextRequest('http://localhost/api/friends', { method: 'POST', body: JSON.stringify(body) }),
  )

beforeEach(() => {
  db.viewer = { id: 'me', email: 'bin@secret.io', name: 'Bin' }
  db.findMany.mockReset().mockImplementation(findFriendships)
  db.findFirst.mockReset().mockResolvedValue(null)
  db.create.mockReset().mockImplementation(async ({ data }: { data: Row }) => ({
    id: 'new',
    status: 'PENDING',
    ...data,
  }))
  db.findUser
    .mockReset()
    .mockImplementation(
      async ({ where, select }: { where: { email: string }; select?: Select }) => {
        const user = Object.values(USERS).find((u) => u.email === where.email)
        return user ? pick(user, select) : null
      },
    )
})

describe('GET /api/friends/requests', () => {
  it('AC-01: returns only id, name and avatar of the other player', async () => {
    const res = await getRequests()
    expect(res.status).toBe(200)
    const text = await res.text()
    expect(JSON.parse(text).data).toEqual({
      received: [
        {
          friendshipId: 'r1',
          type: 'received',
          user: { id: 'an', name: 'An', avatar: '🦊' },
          createdAt: CREATED,
        },
      ],
      sent: [
        {
          friendshipId: 's1',
          type: 'sent',
          user: { id: 'hoa', name: null, avatar: '🐼' },
          createdAt: CREATED,
        },
      ],
    })
    expect(text).not.toContain('email')
    expect(text).not.toContain('@secret.io')
  })

  it('AC-06: rejects signed-out callers before touching the database', async () => {
    db.viewer = null
    const res = await getRequests()
    expect(res.status).toBe(401)
    expect(db.findMany).not.toHaveBeenCalled()
  })
})

describe('POST /api/friends', () => {
  it('AC-05: finds the receiver by email without echoing it', async () => {
    const res = await addFriend({ email: 'hoa@secret.io' })
    expect(res.status).toBe(200)
    expect(db.findUser).toHaveBeenCalledWith(
      expect.objectContaining({ where: { email: 'hoa@secret.io' } }),
    )
    expect(db.create).toHaveBeenCalledWith({ data: { initiatorId: 'me', receiverId: 'hoa' } })
    const text = await res.text()
    expect(JSON.parse(text).data.id).toBe('new')
    expect(text).not.toContain('email')
    expect(text).not.toContain('@secret.io')
  })

  it('AC-05: answers 404 for an unknown email', async () => {
    const res = await addFriend({ email: 'nobody@secret.io' })
    expect(res.status).toBe(404)
    const text = await res.text()
    expect(JSON.parse(text).error).toBe('User not found')
    expect(text).not.toContain('@secret.io')
    expect(db.create).not.toHaveBeenCalled()
  })

  it('AC-05: a request sent by user id does not expose an email', async () => {
    const res = await addFriend({ receiverId: 'hoa' })
    expect(res.status).toBe(200)
    expect(db.findUser).not.toHaveBeenCalled()
    expect(db.create).toHaveBeenCalledWith({ data: { initiatorId: 'me', receiverId: 'hoa' } })
    expect(await res.text()).not.toContain('@secret.io')
  })
})
