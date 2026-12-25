import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const findUnique = vi.fn(async () => ({ settings: { theme: 'dark' } }))
const update = vi.fn(async ({ data }: { data: { settings: Record<string, unknown> } }) => ({
  settings: data.settings,
}))
const getSessionUser = vi.fn(async (): Promise<{ id: string } | null> => ({ id: 'u1' }))

vi.mock('@typing-adventure/db', () => ({
  prisma: {
    user: {
      findUnique: () => findUnique(),
      update: (args: never) => update(args),
    },
  },
  Prisma: {},
}))

vi.mock('@/lib/auth', () => ({ getSessionUser: () => getSessionUser() }))

type Route = typeof import('../route')
let route: Route

function put(body: unknown) {
  return new NextRequest('http://localhost/api/users/me/settings', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

beforeEach(async () => {
  vi.resetModules()
  findUnique.mockClear()
  update.mockClear()
  getSessionUser.mockClear()
  route = await import('../route')
})

describe('PUT /api/users/me/settings hideFromLeaderboard', () => {
  it.each([true, false])('AC-04 accepts %s and merges it', async (value) => {
    const res = await route.PUT(put({ hideFromLeaderboard: value }))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(body.data).toEqual({ theme: 'dark', hideFromLeaderboard: value })
    expect(update.mock.calls[0][0].data.settings).toEqual({
      theme: 'dark',
      hideFromLeaderboard: value,
    })
  })

  it.each([
    ['a string', 'yes'],
    ['a number', 1],
    ['null', null],
    ['an object', { on: true }],
  ])('AC-04 rejects %s with 400 and writes nothing', async (_name, bad) => {
    const res = await route.PUT(put({ hideFromLeaderboard: bad }))
    expect(res.status).toBe(400)
    const body = await res.json()
    expect(body.success).toBe(false)
    expect(update).not.toHaveBeenCalled()
  })
})
