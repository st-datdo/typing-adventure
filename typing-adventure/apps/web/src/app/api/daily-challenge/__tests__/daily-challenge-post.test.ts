import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getDailyKey, getDailyText, replayDailyRun } from '@typing-adventure/game-engine'

const dailyCreate = vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
  id: 'd1',
  ...data,
}))
const userFindUnique = vi.fn(
  async (): Promise<{ settings: Record<string, unknown> } | null> => ({
    settings: { ageGroup: 'kid' },
  }),
)
const getSessionUser = vi.fn(
  async (): Promise<{ id: string; email: string; name: string } | null> => ({
    id: 'u1',
    email: 'u1@x.io',
    name: 'U1',
  }),
)

vi.mock('@typing-adventure/db', () => ({
  prisma: {
    dailyChallengeResult: { create: (args: never) => dailyCreate(args) },
    user: { findUnique: () => userFindUnique() },
  },
}))

vi.mock('@/lib/auth', () => ({
  getSessionUser: () => getSessionUser(),
}))

type Route = typeof import('../route')
let route: Route

const NOW = new Date('2026-12-11T03:00:00Z')

function typeAll(text: string, step = 200) {
  return [...text].map((k, i) => ({ k, t: 1000 + i * step }))
}

function post(body: unknown) {
  return new NextRequest('http://localhost/api/daily-challenge', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  vi.resetModules()
  dailyCreate.mockClear()
  userFindUnique.mockClear()
  getSessionUser.mockClear()
  route = await import('../route')
})

afterEach(() => {
  vi.useRealTimers()
})

describe('POST /api/daily-challenge', () => {
  it('DC-04: stores the server-recomputed result for today and ignores client score', async () => {
    const dayKey = getDailyKey(NOW)
    expect(dayKey).toBe('2026-12-11')
    const keys = typeAll(getDailyText(dayKey))
    const expected = replayDailyRun(getDailyText(dayKey), keys)
    expect(expected).not.toBeNull()

    const res = await route.POST(post({ keys, score: 999999, wpm: 199, accuracy: 100 }))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(body.data).toMatchObject({
      dayKey: '2026-12-11',
      score: expected!.score,
      wpm: expected!.wpm,
      accuracy: expected!.accuracy,
      timeSeconds: expected!.timeSeconds,
    })
    expect(body.data.score).not.toBe(999999)

    expect(dailyCreate).toHaveBeenCalledTimes(1)
    expect(dailyCreate.mock.calls[0][0].data).toMatchObject({
      userId: 'u1',
      dayKey: '2026-12-11',
      ageGroup: 'kid',
      wpm: expected!.wpm,
      accuracy: expected!.accuracy,
      score: expected!.score,
      timeSeconds: expected!.timeSeconds,
    })
  })

  it('DC-04: age group defaults to big when the user has none', async () => {
    userFindUnique.mockResolvedValueOnce({ settings: {} })
    const keys = typeAll(getDailyText(getDailyKey(NOW)))
    const res = await route.POST(post({ keys }))
    expect(res.status).toBe(200)
    expect(dailyCreate.mock.calls[0][0].data).toMatchObject({ ageGroup: 'big' })
  })

  it('DC-05: unauthenticated -> 401 and nothing is written', async () => {
    getSessionUser.mockResolvedValueOnce(null)
    const keys = typeAll(getDailyText(getDailyKey(NOW)))
    const res = await route.POST(post({ keys }))
    expect(res.status).toBe(401)
    expect(dailyCreate).not.toHaveBeenCalled()
  })

  it('DC-05: run that does not finish today text -> 400 and nothing is written', async () => {
    const keys = typeAll(getDailyText(getDailyKey(NOW))).slice(0, -1)
    const res = await route.POST(post({ keys }))
    expect(res.status).toBe(400)
    expect((await res.json()).success).toBe(false)
    expect(dailyCreate).not.toHaveBeenCalled()
  })

  it('DC-05: run typed for another day -> 400 and nothing is written', async () => {
    const keys = typeAll(getDailyText('2026-12-10'))
    const res = await route.POST(post({ keys }))
    expect(res.status).toBe(400)
    expect(dailyCreate).not.toHaveBeenCalled()
  })

  it('DC-05: implausible recomputed result -> 400 and nothing is written', async () => {
    const keys = typeAll(getDailyText(getDailyKey(NOW)), 10)
    const res = await route.POST(post({ keys }))
    expect(res.status).toBe(400)
    expect(dailyCreate).not.toHaveBeenCalled()
  })

  it('DC-05: malformed body -> 400 and nothing is written', async () => {
    for (const body of [
      {},
      { keys: [] },
      { keys: [{ k: 'ab', t: 1 }] },
      { keys: [{ k: 'a', t: -1 }] },
    ]) {
      const res = await route.POST(post(body))
      expect(res.status).toBe(400)
    }
    expect(dailyCreate).not.toHaveBeenCalled()
  })

  it('DC-05: second attempt the same day (P2002) -> 409', async () => {
    dailyCreate.mockRejectedValueOnce(
      Object.assign(new Error('Unique constraint failed'), { code: 'P2002' }),
    )
    const keys = typeAll(getDailyText(getDailyKey(NOW)))
    const res = await route.POST(post({ keys }))
    expect(res.status).toBe(409)
    expect((await res.json()).success).toBe(false)
  })
})
