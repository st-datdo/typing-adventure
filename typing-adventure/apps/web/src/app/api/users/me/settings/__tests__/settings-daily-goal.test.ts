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
  getSessionUser.mockImplementation(async () => ({ id: 'u1' }))
  route = await import('../route')
})

describe('PUT /api/users/me/settings dailyGoalMinutes', () => {
  it.each([5, 15, 60])('DG-03 accepts %s and merges it', async (minutes) => {
    const res = await route.PUT(put({ dailyGoalMinutes: minutes }))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.data).toEqual({ theme: 'dark', dailyGoalMinutes: minutes })
    expect(update.mock.calls[0][0].data.settings).toEqual({
      theme: 'dark',
      dailyGoalMinutes: minutes,
    })
  })

  it.each([
    ['not a multiple of 5', 7],
    ['above 60', 65],
    ['below 5', 0],
    ['a fraction', 7.5],
    ['a string', '10'],
    ['null', null],
  ])('DG-03 rejects %s with 400 and writes nothing', async (_name, bad) => {
    const res = await route.PUT(put({ dailyGoalMinutes: bad }))
    expect(res.status).toBe(400)
    const body = await res.json()
    expect(body.success).toBe(false)
    expect(update).not.toHaveBeenCalled()
  })
})

describe('PUT /api/users/me/settings lockGamesUntilGoal', () => {
  it.each([true, false])('DG-06 accepts %s', async (value) => {
    const res = await route.PUT(put({ lockGamesUntilGoal: value }))
    expect(res.status).toBe(200)
    expect(update.mock.calls[0][0].data.settings).toEqual({
      theme: 'dark',
      lockGamesUntilGoal: value,
    })
  })

  it.each([
    ['a string', 'true'],
    ['a number', 1],
    ['null', null],
  ])('DG-06 rejects %s with 400 and writes nothing', async (_name, bad) => {
    const res = await route.PUT(put({ lockGamesUntilGoal: bad }))
    expect(res.status).toBe(400)
    expect(update).not.toHaveBeenCalled()
  })
})
