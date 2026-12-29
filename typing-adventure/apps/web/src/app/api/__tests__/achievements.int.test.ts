import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { prisma } from '@typing-adventure/db'

const runId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const userId = `it-ach-${runId}`
const practiceUserId = `it-ach-practice-${runId}`
let currentUserId = userId

vi.mock('@/lib/auth', () => ({
  getSessionUser: async () => ({
    id: currentUserId,
    email: `${currentUserId}@int.test`,
    name: 'Ach',
  }),
}))

const { POST } = await import('@/app/api/achievements/check/route')
const { GET: getUser } = await import('@/app/api/users/[id]/route')

const EXPECTED = ['first_game', 'perfect']
const SKILL_IDS = ['combo_50', 'cps_5', 'perfect', 'three_star_all']

const qualifyingGames = (gameMode: string) =>
  ['easy', 'medium', 'hard'].map((level) => ({
    userId: practiceUserId,
    gameMode,
    level,
    wpm: 12,
    cps: 5,
    accuracy: 100,
    score: 50,
    stars: 3,
    timeSeconds: 30,
    wordCount: 5,
    maxCombo: 50,
  }))

async function check(): Promise<string[]> {
  const res = await POST(
    new NextRequest('http://localhost/api/achievements/check', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ goalStreak: 0 }),
    }),
  )
  expect(res.status).toBe(200)
  return (await res.json()).data.newUnlocks
}

async function cleanup() {
  await prisma.user.deleteMany({ where: { id: { in: [userId, practiceUserId] } } })
}

beforeAll(async () => {
  await cleanup()
  await prisma.user.create({
    data: {
      id: userId,
      name: 'Ach',
      email: `${userId}@int.test`,
      records: { create: { totalGames: 1, totalWords: 5, dayStreak: 1, maxDayStreak: 1 } },
    },
  })
  await prisma.gameSession.create({
    data: {
      userId,
      gameMode: 'classic',
      level: 'easy',
      wpm: 12,
      cps: 1,
      accuracy: 100,
      score: 50,
      stars: 2,
      timeSeconds: 30,
      wordCount: 5,
      maxCombo: 10,
    },
  })
})

afterAll(async () => {
  await cleanup()
  await prisma.$disconnect()
})

describe('integration: achievements', () => {
  it('AC-01 AC-07 check stores each unlock once and the profile API returns them', async () => {
    expect((await check()).sort()).toEqual(EXPECTED)
    expect(await check()).toEqual([])

    const stored = await prisma.userAchievement.findMany({ where: { userId } })
    expect(stored.map((a) => a.achievementId).sort()).toEqual(EXPECTED)

    const res = await getUser(new NextRequest(`http://localhost/api/users/${userId}`), {
      params: Promise.resolve({ id: userId }),
    })
    expect(res.status).toBe(200)
    const body = await res.json()
    const ids = body.data.achievements.map((a: { achievementId: string }) => a.achievementId)
    expect(ids.sort()).toEqual(EXPECTED)
  })

  it('AC-07 practice games unlock no skill achievement until classic games qualify', async () => {
    currentUserId = practiceUserId
    try {
      await prisma.user.create({
        data: { id: practiceUserId, name: 'Ach', email: `${practiceUserId}@int.test` },
      })
      await prisma.gameSession.createMany({
        data: [...qualifyingGames('custom'), ...qualifyingGames('weakPractice')],
      })
      expect(await check()).toEqual([])

      await prisma.gameSession.createMany({ data: qualifyingGames('classic') })
      expect((await check()).sort()).toEqual(SKILL_IDS)
    } finally {
      currentUserId = userId
    }
  })
})
