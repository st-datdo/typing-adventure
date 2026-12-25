import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { verifyDailyTicket } from '@/lib/daily-ticket'

const findUnique = vi.fn(async (_args: unknown): Promise<{ id: string } | null> => null)
const getSessionUser = vi.fn(async (): Promise<{ id: string } | null> => ({ id: 'u1' }))

vi.mock('@typing-adventure/db', () => ({
  prisma: { dailyChallengeResult: { findUnique: (args: unknown) => findUnique(args) } },
}))

vi.mock('@/lib/auth', () => ({
  getSessionUser: () => getSessionUser(),
}))

const NOW = new Date('2026-12-11T17:30:00Z')
let route: typeof import('../route')

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  vi.stubEnv('AUTH_SECRET', 'unit-test')
  vi.resetModules()
  findUnique.mockClear()
  getSessionUser.mockClear()
  route = await import('../route')
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.useRealTimers()
})

describe('POST /api/daily-challenge/start', () => {
  it('DCU-02: gives the Vietnam day and a ticket for this user', async () => {
    const res = await route.POST()
    expect(res.status).toBe(200)
    const { data } = await res.json()
    expect(Object.keys(data).sort()).toEqual(['dayKey', 'ticket'])
    expect(data.dayKey).toBe('2026-12-12')
    expect(verifyDailyTicket(data.ticket, 'u1', NOW.getTime())).toEqual({
      dayKey: '2026-12-12',
      issuedAt: NOW.getTime(),
    })
    expect(findUnique.mock.calls[0][0]).toMatchObject({
      where: { userId_dayKey: { userId: 'u1', dayKey: '2026-12-12' } },
    })
  })

  it('DCU-02: 401 without a session', async () => {
    getSessionUser.mockResolvedValueOnce(null)
    expect((await route.POST()).status).toBe(401)
    expect(findUnique).not.toHaveBeenCalled()
  })

  it('DCU-02: 409 without a ticket when today is already played', async () => {
    findUnique.mockResolvedValueOnce({ id: 'd1' })
    const res = await route.POST()
    expect(res.status).toBe(409)
    expect(await res.json()).toEqual({ success: false, error: 'Already played today' })
  })

  it('DCU-02: 500 without a ticket or details when AUTH_SECRET is missing', async () => {
    vi.stubEnv('AUTH_SECRET', '')
    const res = await route.POST()
    expect(res.status).toBe(500)
    const body = await res.json()
    expect(body.data).toBeUndefined()
    expect(body.error).not.toContain('AUTH_SECRET')
  })

  it('DCU-02: 500 without database details when the lookup fails', async () => {
    findUnique.mockRejectedValueOnce(new Error('db password'))
    const res = await route.POST()
    expect(res.status).toBe(500)
    expect((await res.json()).error).not.toContain('db password')
  })

  it('DCU-02: 429 after 10 requests in a minute', async () => {
    for (let i = 0; i < 10; i++) expect((await route.POST()).status).toBe(200)
    expect((await route.POST()).status).toBe(429)
  })
})
