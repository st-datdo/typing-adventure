import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { LESSONS } from '@typing-adventure/game-engine'

const create = vi.fn(async (_args: { data: Record<string, unknown> }) => ({ id: 's1' }))
const upsert = vi.fn(async () => ({ id: 'r1' }))

vi.mock('@typing-adventure/db', () => ({
  prisma: {
    gameSession: { create: (args: never) => create(args) },
    userRecord: { findUnique: async () => null, upsert: () => upsert() },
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
  route = await import('../route')
})

const post = (over: Record<string, unknown>) =>
  route.POST(
    new NextRequest('http://localhost/api/sessions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        gameMode: 'lesson',
        level: 'easy',
        wpm: 60,
        cps: 5,
        accuracy: 100,
        score: 3672,
        stars: 3,
        timeSeconds: 10,
        wordCount: 10,
        maxCombo: 51,
        mistakeMap: {},
        ...over,
      }),
    }),
  )

describe('POST /api/sessions lessonIndex', () => {
  it.each([-1, LESSONS.length, 1.5])('AC-05 rejects %s and writes nothing', async (lessonIndex) => {
    expect((await post({ lessonIndex })).status).toBe(400)
    expect(create).not.toHaveBeenCalled()
    expect(upsert).not.toHaveBeenCalled()
  })

  it.each([0, LESSONS.length - 1])('AC-06 saves lesson %s', async (lessonIndex) => {
    expect((await post({ lessonIndex })).status).toBe(200)
    expect(create).toHaveBeenCalledTimes(1)
    expect(create.mock.calls[0][0].data.lessonIndex).toBe(lessonIndex)
  })

  it.each(['lesson', 'classic'])('AC-06 saves a %s game without lessonIndex', async (gameMode) => {
    expect((await post({ gameMode })).status).toBe(200)
    expect(create).toHaveBeenCalledTimes(1)
    expect(create.mock.calls[0][0].data.lessonIndex).toBeUndefined()
  })
})
