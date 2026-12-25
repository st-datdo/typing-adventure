import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { prisma, Prisma } from '@typing-adventure/db'
import { GET as getLeaderboard } from '@/app/api/leaderboard/route'
import { GET as getFriends } from '@/app/api/leaderboard/friends/route'

const auth = vi.hoisted(() => ({ userId: '' }))

vi.mock('@/lib/auth', () => ({
  getSessionUser: async () => ({ id: auth.userId, email: 'me@int.test', name: 'Me' }),
}))

interface Row {
  rank: number
  userId: string
  score: number
}

const runId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const prefix = `it-lbh-${runId}-`
const uid = (name: string) => `${prefix}${name}`
const HIGH = 2_000_000_000
const QUERY = 'mode=challenge&level=hard'
const PERIODS = ['all', 'weekly', 'daily'] as const

const addUser = (name: string, settings: Prisma.InputJsonObject) =>
  prisma.user.create({ data: { id: uid(name), name: `Name ${name}`, settings } })

const addGame = (name: string, score: number) =>
  prisma.gameSession.create({
    data: {
      userId: uid(name),
      gameMode: 'challenge',
      level: 'hard',
      wpm: 10,
      cps: 1,
      accuracy: 90,
      score,
      stars: 1,
      timeSeconds: 60,
      wordCount: 10,
    },
  })

async function board(query: string) {
  const res = await getLeaderboard(
    new NextRequest(`http://localhost/api/leaderboard?${QUERY}&${query}`),
  )
  expect(res.status).toBe(200)
  return (await res.json()) as { data: Row[]; meta: { total: number } }
}

async function cleanup() {
  await prisma.friendship.deleteMany({ where: { initiatorId: { startsWith: prefix } } })
  await prisma.user.deleteMany({ where: { id: { startsWith: prefix } } })
}

beforeAll(async () => {
  const rows = await prisma.$queryRaw<{ schema: string }[]>`select current_schema() as schema`
  expect(rows[0].schema).toMatch(/^wt_[a-z0-9_]+$/)
})

afterEach(cleanup)

afterAll(async () => {
  await prisma.$disconnect()
})

describe('integration: hidden players on the leaderboards', () => {
  it.each(PERIODS)('AC-05 %s board skips a hidden player in rows, total and pages', async (p) => {
    const before = (await board(`period=${p}&limit=1`)).meta.total
    await addUser('hidden', { hideFromLeaderboard: true })
    await addUser('first', {})
    await addUser('second', {})
    await addGame('hidden', HIGH + 3)
    await addGame('first', HIGH + 2)
    await addGame('second', HIGH + 1)

    const full = await board(`period=${p}&limit=100`)
    expect(full.data.map((r) => r.userId)).not.toContain(uid('hidden'))
    expect(full.meta.total).toBe(before + 2)

    const pages = [
      await board(`period=${p}&limit=1&offset=0`),
      await board(`period=${p}&limit=1&offset=1`),
    ]
    expect(pages.map(({ data }) => data.map((r) => [r.rank, r.userId]))).toEqual([
      [[1, uid('first')]],
      [[2, uid('second')]],
    ])
    expect(pages.map(({ meta }) => meta.total)).toEqual([before + 2, before + 2])
  })

  it('AC-06 only a boolean true hides a player', async () => {
    const before = (await board('limit=1')).meta.total
    await addUser('empty', {})
    await addUser('off', { hideFromLeaderboard: false })
    await addUser('text', { hideFromLeaderboard: 'true' })
    await addGame('empty', HIGH + 3)
    await addGame('off', HIGH + 2)
    await addGame('text', HIGH + 1)
    const { data, meta } = await board('limit=100')
    const mine = data.filter((r) => r.userId.startsWith(prefix))
    expect(mine.map((r) => r.userId)).toEqual([uid('empty'), uid('off'), uid('text')])
    expect(meta.total).toBe(before + 3)
  })

  it('AC-07 friends board still shows a hidden friend and the hidden viewer', async () => {
    auth.userId = uid('me')
    await addUser('me', { hideFromLeaderboard: true })
    await addUser('friend', { hideFromLeaderboard: true })
    await prisma.friendship.create({
      data: { initiatorId: uid('me'), receiverId: uid('friend'), status: 'ACCEPTED' },
    })
    await addGame('me', 200)
    await addGame('friend', 100)
    const res = await getFriends(
      new NextRequest(`http://localhost/api/leaderboard/friends?${QUERY}`),
    )
    expect(res.status).toBe(200)
    const { data } = (await res.json()) as { data: (Row & { isMe: boolean })[] }
    expect(data.map((r) => [r.rank, r.userId, r.isMe])).toEqual([
      [1, uid('me'), true],
      [2, uid('friend'), false],
    ])
  })
})
