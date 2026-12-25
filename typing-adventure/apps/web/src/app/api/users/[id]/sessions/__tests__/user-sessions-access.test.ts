import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GET } from '../route'

const { getSessionUser, findUnique, findFirst, findMany } = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  findUnique: vi.fn(),
  findFirst: vi.fn(),
  findMany: vi.fn(),
}))

vi.mock('@/lib/auth', () => ({ getSessionUser }))

vi.mock('@typing-adventure/db', () => ({
  prisma: {
    user: { findUnique },
    friendship: { findFirst },
    gameSession: { findMany },
  },
}))

const GAMES = [{ wpm: 30, accuracy: 97, score: 500, level: 'easy', gameMode: 'classic' }]

let friendship: { initiatorId: string; receiverId: string; status: string } | null = null

async function read() {
  const res = await GET(new NextRequest('http://localhost/api/users/kid/sessions?limit=20'), {
    params: Promise.resolve({ id: 'kid' }),
  })
  return { status: res.status, body: await res.json() }
}

beforeEach(() => {
  friendship = null
  getSessionUser.mockReset().mockResolvedValue(null)
  findUnique.mockReset().mockResolvedValue({ id: 'kid', parentId: 'mom' })
  findMany.mockReset().mockResolvedValue(GAMES)
  findFirst
    .mockReset()
    .mockImplementation(
      async ({
        where,
      }: {
        where: { status: string; OR: { initiatorId: string; receiverId: string }[] }
      }) => {
        const row = friendship
        if (!row || row.status !== where.status) return null
        const match = where.OR.some(
          (o) => o.initiatorId === row.initiatorId && o.receiverId === row.receiverId,
        )
        return match ? { id: 'f1' } : null
      },
    )
})

describe('AC-03 GET /api/users/[id]/sessions', () => {
  it('answers 401 to a guest without reading games', async () => {
    expect(await read()).toEqual({
      status: 401,
      body: { success: false, error: 'Unauthorized' },
    })
    expect(findMany).not.toHaveBeenCalled()
  })

  it.each([null, 'PENDING', 'BLOCKED'])(
    'answers 403 to a stranger with friendship %s without reading games',
    async (status) => {
      getSessionUser.mockResolvedValue({ id: 'stranger', parentId: null })
      if (status) friendship = { initiatorId: 'stranger', receiverId: 'kid', status }
      expect(await read()).toEqual({
        status: 403,
        body: { success: false, error: 'Forbidden' },
      })
      expect(findMany).not.toHaveBeenCalled()
    },
  )

  const viewers: [string, string, string | null, [string, string] | null][] = [
    ['the owner', 'kid', 'mom', null],
    ['the parent', 'mom', null, null],
    ['a friend who sent the invite', 'pal', null, ['pal', 'kid']],
    ['a friend who received the invite', 'pal', null, ['kid', 'pal']],
  ]

  it.each(viewers)('gives %s the games', async (_label, id, parentId, invite) => {
    getSessionUser.mockResolvedValue({ id, parentId })
    if (invite) {
      friendship = { initiatorId: invite[0], receiverId: invite[1], status: 'ACCEPTED' }
    }
    expect(await read()).toEqual({ status: 200, body: { success: true, data: GAMES } })
    expect(findMany.mock.calls[0][0]).toMatchObject({ where: { userId: 'kid' }, take: 20 })
  })
})
