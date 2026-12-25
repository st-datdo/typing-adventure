import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GET } from '../route'

type Select = Record<string, unknown>

const { getSessionUser, findUnique, findFirst } = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  findUnique: vi.fn(),
  findFirst: vi.fn(),
}))

vi.mock('@/lib/auth', () => ({ getSessionUser }))

vi.mock('@typing-adventure/db', () => ({
  prisma: { user: { findUnique }, friendship: { findFirst } },
}))

const PLAYED_AT = new Date('2026-12-20T03:00:00.000Z')

const KID = {
  id: 'kid',
  name: 'Minh Anh',
  avatar: '🐯',
  email: 'kid@x.io',
  parentId: 'mom',
  createdAt: PLAYED_AT,
  records: {
    bestWpm: { easy: 30 },
    bestAccuracy: { easy: 97 },
    bestScore: { easy: 500 },
    totalGames: 12,
    totalWords: 340,
    dayStreak: 5,
    maxDayStreak: 9,
    lastPlayDate: PLAYED_AT,
  },
  achievements: [{ achievementId: 'first_game', unlockedAt: PLAYED_AT }],
  raceResults: [{ wpm: 31, accuracy: 96, position: 1, finishTime: 40, createdAt: PLAYED_AT }],
}

const LIMITED = {
  id: 'kid',
  name: 'Min***',
  avatar: '🐯',
  records: {
    bestWpm: { easy: 30 },
    bestAccuracy: { easy: 97 },
    bestScore: { easy: 500 },
    totalGames: 12,
    totalWords: 340,
  },
  achievements: [{ achievementId: 'first_game' }],
  limited: true,
}

const SECRETS =
  /Minh Anh|createdAt|dayStreak|maxDayStreak|lastPlayDate|unlockedAt|raceResults|email|parentId/

let target: Record<string, unknown> | null = KID
let friendship: { initiatorId: string; receiverId: string; status: string } | null = null

function project(value: unknown, select: Select): unknown {
  if (Array.isArray(value)) return value.map((v) => project(v, select))
  if (value === null || typeof value !== 'object') return value
  const source = value as Record<string, unknown>
  return Object.fromEntries(
    Object.entries(select)
      .filter(([key, picked]) => picked && key in source)
      .map(([key, picked]) => {
        const nested = typeof picked === 'object' ? (picked as { select?: Select }).select : null
        return [key, nested ? project(source[key], nested) : source[key]]
      }),
  )
}

async function read(id = 'kid') {
  const res = await GET(new NextRequest(`http://localhost/api/users/${id}`), {
    params: Promise.resolve({ id }),
  })
  return { status: res.status, body: await res.json() }
}

beforeEach(() => {
  target = KID
  friendship = null
  getSessionUser.mockReset().mockResolvedValue(null)
  findUnique
    .mockReset()
    .mockImplementation(async ({ select }: { select: Select }) => project(target, select))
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

describe('AC-01 GET /api/users/[id] limited profile', () => {
  const viewers: [string, string | null, string | null][] = [
    ['a guest', null, null],
    ['a signed-in stranger', 'stranger', null],
    ['a PENDING friend', 'stranger', 'PENDING'],
    ['a BLOCKED friend', 'stranger', 'BLOCKED'],
  ]

  it.each(viewers)('gives %s only the public keys', async (_label, viewerId, status) => {
    if (viewerId) getSessionUser.mockResolvedValue({ id: viewerId, parentId: null })
    if (status) friendship = { initiatorId: 'stranger', receiverId: 'kid', status }
    const { status: code, body } = await read()
    expect(code).toBe(200)
    expect(body).toEqual({ success: true, data: LIMITED })
    expect(JSON.stringify(body)).not.toMatch(SECRETS)
  })

  it('does not read private columns and does not order by unlock time', async () => {
    await read()
    expect(JSON.stringify(findUnique.mock.calls)).not.toMatch(
      /createdAt|dayStreak|maxDayStreak|lastPlayDate|unlockedAt|raceResults/,
    )
  })

  it('masks a short name and keeps null records', async () => {
    target = { ...KID, name: 'Bảo', records: null, achievements: [] }
    const { body } = await read()
    expect(body.data).toEqual({
      ...LIMITED,
      name: 'B***',
      records: null,
      achievements: [],
    })
  })
})

describe('AC-02 GET /api/users/[id] full profile', () => {
  const viewers: [string, string, string | null, [string, string] | null][] = [
    ['the owner', 'kid', 'mom', null],
    ['the parent', 'mom', null, null],
    ['a sibling', 'sibling', 'mom', null],
    ['a friend who sent the invite', 'pal', null, ['pal', 'kid']],
    ['a friend who received the invite', 'pal', null, ['kid', 'pal']],
  ]

  it.each(viewers)('gives %s the full profile', async (_label, id, parentId, invite) => {
    getSessionUser.mockResolvedValue({ id, parentId })
    if (invite) {
      friendship = { initiatorId: invite[0], receiverId: invite[1], status: 'ACCEPTED' }
    }
    const { status, body } = await read()
    expect(status).toBe(200)
    expect(Object.keys(body.data).sort()).toEqual([
      'achievements',
      'avatar',
      'createdAt',
      'id',
      'limited',
      'name',
      'raceResults',
      'records',
    ])
    expect(body.data).toMatchObject({
      name: 'Minh Anh',
      createdAt: PLAYED_AT.toISOString(),
      limited: false,
      records: { totalGames: 12, maxDayStreak: 9 },
      achievements: [{ achievementId: 'first_game', unlockedAt: PLAYED_AT.toISOString() }],
      raceResults: [{ wpm: 31, position: 1 }],
    })
    expect(body.data.records).not.toHaveProperty('lastPlayDate')
  })

  it('marks a full profile without records as not limited', async () => {
    getSessionUser.mockResolvedValue({ id: 'kid', parentId: 'mom' })
    target = { ...KID, records: null }
    expect((await read()).body.data).toMatchObject({ records: null, limited: false })
  })

  it('refuses a parent of another family', async () => {
    getSessionUser.mockResolvedValue({ id: 'otherMom', parentId: null })
    expect((await read()).body.data).toEqual(LIMITED)
  })

  it.each([null, { id: 'stranger', parentId: null }, { id: 'ghost', parentId: null }])(
    'answers 404 for a missing user to viewer %j',
    async (viewer) => {
      target = null
      getSessionUser.mockResolvedValue(viewer)
      expect(await read('ghost')).toEqual({
        status: 404,
        body: { success: false, error: 'User not found' },
      })
    },
  )

  it('answers a generic 500 when the access check fails', async () => {
    getSessionUser.mockResolvedValue({ id: 'stranger', parentId: null })
    findFirst.mockRejectedValue(new Error('relation "Friendship" is broken'))
    expect(await read()).toEqual({
      status: 500,
      body: { success: false, error: 'Failed to fetch user' },
    })
  })
})
