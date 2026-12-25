import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { prisma } from '@typing-adventure/db'
import { GET as getHistory, POST } from '@/app/api/sessions/route'
import { GET as getLeaderboard } from '@/app/api/leaderboard/route'
import { GET as getFriends } from '@/app/api/leaderboard/friends/route'
import { sumMistakesByKey } from '@/lib/mistake-heatmap-query'

const auth = vi.hoisted(() => ({ userId: '' }))

vi.mock('@/lib/auth', () => ({
  getSessionUser: async () => ({ id: auth.userId, email: 'me@int.test', name: 'Me' }),
}))

const runId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const prefix = `it-ps-${runId}-`
const CLASSIC_SCORE = 4_000_000
const PRACTICE_SCORE = 4_400_000
const PRACTICE_MODES = ['custom', 'weakPractice']
const zero = { easy: 0, medium: 0, hard: 0 }
let games = 0

async function play(gameMode: string, score: number, mistakeMap: Record<string, number> = {}) {
  const res = await POST(
    new NextRequest('http://localhost/api/sessions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        gameMode,
        level: 'hard',
        wpm: 60,
        cps: 5,
        accuracy: 100,
        score,
        stars: 3,
        timeSeconds: 600,
        wordCount: 600,
        maxCombo: 3000,
        mistakeMap,
      }),
    }),
  )
  expect(res.status).toBe(200)
  return ((await res.json()) as { data: { id: string } }).data.id
}

async function scores(get: (req: NextRequest) => Promise<Response>, path: string) {
  const res = await get(
    new NextRequest(`http://localhost${path}?mode=classic&level=hard&limit=100`),
  )
  expect(res.status).toBe(200)
  const { data } = (await res.json()) as { data: { userId: string; score: number }[] }
  return data.filter((row) => row.userId === auth.userId).map((row) => row.score)
}

beforeAll(async () => {
  const rows = await prisma.$queryRaw<{ schema: string }[]>`select current_schema() as schema`
  expect(rows[0].schema).toMatch(/^wt_[a-z0-9_]+$/)
})

beforeEach(async () => {
  auth.userId = `${prefix}${games++}`
  await prisma.user.create({ data: { id: auth.userId, name: 'Player' } })
})

afterEach(async () => {
  await prisma.user.deleteMany({ where: { id: { startsWith: prefix } } })
})

afterAll(async () => {
  await prisma.$disconnect()
})

describe('integration: practice sessions', () => {
  it.each(PRACTICE_MODES)('AC-02: %s is stored under its own mode', async (mode) => {
    const id = await play(mode, PRACTICE_SCORE)
    const row = await prisma.gameSession.findUniqueOrThrow({ where: { id } })
    expect(row).toMatchObject({ userId: auth.userId, gameMode: mode, score: PRACTICE_SCORE })
  })

  it('AC-03: practice never reaches the classic boards, a lower classic game does', async () => {
    for (const mode of PRACTICE_MODES) await play(mode, PRACTICE_SCORE)
    expect(await scores(getLeaderboard, '/api/leaderboard')).toEqual([])
    expect(await scores(getFriends, '/api/leaderboard/friends')).toEqual([])

    await play('classic', CLASSIC_SCORE)
    expect(await scores(getLeaderboard, '/api/leaderboard')).toEqual([CLASSIC_SCORE])
    expect(await scores(getFriends, '/api/leaderboard/friends')).toEqual([CLASSIC_SCORE])
  })

  it('AC-04 AC-05: practice counts games, words, streak and mistakes but no bests', async () => {
    const since = new Date(Date.now() - 60 * 60 * 1000)
    const key = `k-${runId}`
    const before = (await sumMistakesByKey(since))[key] ?? 0
    await play('custom', PRACTICE_SCORE, { [key]: 2 })
    await play('weakPractice', PRACTICE_SCORE, { [key]: 3 })

    const record = await prisma.userRecord.findUniqueOrThrow({ where: { userId: auth.userId } })
    expect(record).toMatchObject({
      bestWpm: zero,
      bestAccuracy: zero,
      bestScore: zero,
      totalGames: 2,
      totalWords: 1200,
      dayStreak: 1,
    })
    expect((await sumMistakesByKey(since))[key]).toBe(before + 5)

    const res = await getHistory(new NextRequest('http://localhost/api/sessions'))
    const { data } = (await res.json()) as { data: { gameMode: string }[] }
    expect(data.map((item) => item.gameMode).sort()).toEqual(PRACTICE_MODES)
  })
})
