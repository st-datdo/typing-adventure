import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Data = Record<string, unknown>

let record: Data | null = null
const create = vi.fn(async (_args: { data: Data }) => ({ id: 's1' }))
const upsert = vi.fn(async (_args: { update: Data; create: Data }) => ({ id: 'r1' }))

vi.mock('@typing-adventure/db', () => ({
  prisma: {
    gameSession: { create: (args: never) => create(args) },
    userRecord: {
      findUnique: async () => record,
      upsert: (args: never) => upsert(args),
    },
  },
}))

vi.mock('@/lib/auth', () => ({
  getSessionUser: async () => ({ id: 'u1', email: 'u1@x.io', name: 'U1' }),
}))

type Route = typeof import('../route')
let route: Route

beforeEach(async () => {
  vi.resetModules()
  vi.clearAllMocks()
  record = null
  route = await import('../route')
})

const post = (gameMode: string) =>
  route.POST(
    new NextRequest('http://localhost/api/sessions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        gameMode,
        level: 'hard',
        wpm: 60,
        cps: 5,
        accuracy: 100,
        score: 3672,
        stars: 3,
        timeSeconds: 10,
        wordCount: 10,
        maxCombo: 51,
        mistakeMap: { a: 1 },
      }),
    }),
  )

const zero = { easy: 0, medium: 0, hard: 0 }
const oldBests = {
  bestWpm: { easy: 20, medium: 0, hard: 30 },
  bestAccuracy: { easy: 90, medium: 0, hard: 80 },
  bestScore: { easy: 500, medium: 0, hard: 700 },
}

const oldRecord = () => ({
  ...oldBests,
  dayStreak: 1,
  maxDayStreak: 4,
  lastPlayDate: new Date(Date.now() - 24 * 60 * 60 * 1000),
})

describe.each(['custom', 'weakPractice'])('POST /api/sessions with %s', (mode) => {
  it('AC-02 saves the session under its own mode', async () => {
    expect((await post(mode)).status).toBe(200)
    expect(create).toHaveBeenCalledTimes(1)
    expect(create.mock.calls[0][0].data).toMatchObject({
      gameMode: mode,
      level: 'hard',
      score: 3672,
      mistakeMap: { a: 1 },
    })
  })

  it('AC-04 AC-05 keeps existing bests but counts the game', async () => {
    record = oldRecord()
    await post(mode)
    expect(upsert.mock.calls[0][0].update).toMatchObject({
      ...oldBests,
      totalGames: { increment: 1 },
      totalWords: { increment: 10 },
      dayStreak: 2,
      maxDayStreak: 4,
    })
  })

  it('AC-04 AC-05 starts a new player with zero bests and one game', async () => {
    await post(mode)
    expect(upsert.mock.calls[0][0].create).toMatchObject({
      bestWpm: zero,
      bestAccuracy: zero,
      bestScore: zero,
      totalGames: 1,
      totalWords: 10,
      dayStreak: 1,
    })
  })
})

describe('POST /api/sessions with other modes', () => {
  it('AC-02 rejects an unknown mode', async () => {
    expect((await post('words')).status).toBe(400)
    expect(create).not.toHaveBeenCalled()
    expect(upsert).not.toHaveBeenCalled()
  })

  it('AC-04 classic still raises the bests', async () => {
    record = oldRecord()
    await post('classic')
    const { update, create: created } = upsert.mock.calls[0][0]
    expect(update).toMatchObject({
      bestWpm: { ...oldBests.bestWpm, hard: 60 },
      bestAccuracy: { ...oldBests.bestAccuracy, hard: 100 },
      bestScore: { ...oldBests.bestScore, hard: 3672 },
    })
    expect(created).toMatchObject({ bestWpm: { hard: 60 } })
  })
})

describe('GameEngine wiring', () => {
  it('AC-02 sends the session mode of the finished game', () => {
    const source = readFileSync(
      fileURLToPath(new URL('../../../../components/game/GameEngine.tsx', import.meta.url)),
      'utf8',
    )
    expect(source).toMatch(/saveSession\(\{\s*gameMode: sessionModeOf\(gameState\),/)
  })
})
