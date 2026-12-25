import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const findUnique = vi.fn(async (): Promise<{ settings: unknown } | null> => null)
const update = vi.fn(async ({ data }: { data: { settings: Record<string, unknown> } }) => ({
  settings: data.settings,
}))

vi.mock('@typing-adventure/db', () => ({
  prisma: {
    user: {
      findUnique: () => findUnique(),
      update: (args: never) => update(args),
    },
  },
  Prisma: {},
}))

vi.mock('@/lib/auth', () => ({ getSessionUser: async () => ({ id: 'u1' }) }))

type Route = typeof import('../route')
let route: Route

function put(body: unknown) {
  return route.PUT(
    new NextRequest('http://localhost/api/users/me/settings', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  )
}

const written = () => update.mock.calls[0][0].data.settings

beforeEach(async () => {
  vi.resetModules()
  findUnique.mockReset()
  findUnique.mockResolvedValue({ settings: { theme: 'dark' } })
  update.mockClear()
  route = await import('../route')
})

describe('PUT /api/users/me/settings known keys', () => {
  it.each([
    ['breakMinutes', 0],
    ['breakMinutes', 15],
    ['breakMinutes', 20],
    ['breakMinutes', 30],
    ['postureSeen', true],
    ['postureSeen', false],
    ['ghostSource', 'off'],
    ['ghostSource', 'best'],
    ['ghostSource', 'average'],
    ['ghostSource', 'last'],
  ])('SS-01 accepts %s %s and merges it', async (key, value) => {
    const res = await put({ [key]: value })
    expect(res.status).toBe(200)
    expect(written()).toEqual({ theme: 'dark', [key]: value })
    expect((await res.json()).data).toEqual({ theme: 'dark', [key]: value })
  })

  it.each([
    ['breakMinutes', 7],
    ['breakMinutes', '15'],
    ['breakMinutes', null],
    ['ghostSource', 'abc'],
    ['ghostSource', null],
    ['postureSeen', 'true'],
    ['postureSeen', null],
    ['hideFromLeaderboard', 1],
    ['hideFromLeaderboard', null],
  ])('SS-02 rejects %s %j with 400 and writes nothing', async (key, bad) => {
    const res = await put({ theme: 'light', [key]: bad })
    expect(res.status).toBe(400)
    expect((await res.json()).success).toBe(false)
    expect(update).not.toHaveBeenCalled()
  })

  it('SS-03 drops an undeclared key but saves the valid setting sent with it', async () => {
    const res = await put({ theme: 'light', junk: 'x'.repeat(10000) })
    expect(res.status).toBe(200)
    expect(written()).toEqual({ theme: 'light' })
  })

  it('SS-04 removes undeclared keys already stored and keeps the declared ones', async () => {
    findUnique.mockResolvedValue({ settings: { theme: 'dark', ghostSource: 'best', junk: 1 } })
    const res = await put({ soundEnabled: false })
    expect(res.status).toBe(200)
    expect(written()).toEqual({ theme: 'dark', ghostSource: 'best', soundEnabled: false })
  })

  it.each([
    ['no user row', null],
    ['null settings', { settings: null }],
  ])('SS-04 saves with %s', async (_name, row) => {
    findUnique.mockResolvedValue(row)
    const res = await put({ soundEnabled: false })
    expect(res.status).toBe(200)
    expect(written()).toEqual({ soundEnabled: false })
  })

  it('SS-05 saves hideFromLeaderboard', async () => {
    const res = await put({ hideFromLeaderboard: true })
    expect(res.status).toBe(200)
    expect(written()).toEqual({ theme: 'dark', hideFromLeaderboard: true })
  })

  it('SS-05 keeps a stored hideFromLeaderboard when another setting is saved', async () => {
    findUnique.mockResolvedValue({ settings: { theme: 'dark', hideFromLeaderboard: true } })
    const res = await put({ theme: 'light' })
    expect(res.status).toBe(200)
    expect(written()).toEqual({ theme: 'light', hideFromLeaderboard: true })
  })
})
