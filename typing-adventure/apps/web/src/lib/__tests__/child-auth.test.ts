import { beforeEach, describe, expect, it, vi } from 'vitest'

const compare = vi.fn(async (pin: string, hash: string) => hash === `hash:${pin}`)

vi.mock('bcryptjs', () => ({
  default: { compare: (a: string, b: string) => compare(a, b) },
  compare: (a: string, b: string) => compare(a, b),
}))

vi.mock('@typing-adventure/db', () => ({ prisma: { user: {} } }))

import { authorizeChildPin } from '../child-auth'

const NOW = 1_700_000_000_000

interface ChildRow {
  id: string
  name: string | null
  avatar: string
  parentId: string | null
  pinHash: string | null
  pinFailCount: number
  pinLockedUntil: Date | null
}

function child(overrides: Partial<ChildRow> = {}): ChildRow {
  return {
    id: 'kid1',
    name: 'Bi',
    avatar: '🐼',
    parentId: 'parent1',
    pinHash: 'hash:0427',
    pinFailCount: 0,
    pinLockedUntil: null,
    ...overrides,
  }
}

let row: ChildRow | null
const findUnique = vi.fn(async () => row)
const update = vi.fn(async (args: { where: { id: string }; data: Record<string, unknown> }) => ({
  ...row,
  ...args.data,
}))
const db = { user: { findUnique, update } }

function run(input: unknown, household: string | null) {
  return authorizeChildPin(input as never, household, NOW, db as never)
}

beforeEach(() => {
  row = child()
  findUnique.mockClear()
  update.mockClear()
  compare.mockClear()
})

describe('authorizeChildPin', () => {
  it('CP-03 returns the child user and resets the failure state for a correct PIN in the same household', async () => {
    row = child({ pinFailCount: 3 })
    const res = await run({ childId: 'kid1', pin: '0427' }, 'parent1')
    expect(res).toEqual({
      ok: true,
      user: { id: 'kid1', name: 'Bi', image: '🐼', parentId: 'parent1' },
    })
    expect(update).toHaveBeenCalledTimes(1)
    expect(update.mock.calls[0][0].where).toEqual({ id: 'kid1' })
    expect(update.mock.calls[0][0].data).toEqual({ pinFailCount: 0, pinLockedUntil: null })
  })

  it('CP-03 a previous lock that already expired does not block a correct PIN', async () => {
    row = child({ pinLockedUntil: new Date(NOW - 1) })
    const res = await run({ childId: 'kid1', pin: '0427' }, 'parent1')
    expect(res.ok).toBe(true)
  })

  it('CP-03 wrong PIN returns wrong_pin and stores the next failure count', async () => {
    row = child({ pinFailCount: 1 })
    const res = await run({ childId: 'kid1', pin: '1111' }, 'parent1')
    expect(res).toEqual({ ok: false, code: 'wrong_pin' })
    expect(update).toHaveBeenCalledTimes(1)
    expect(update.mock.calls[0][0].data).toEqual({ pinFailCount: 2, pinLockedUntil: null })
  })

  it('CP-03 the 5th wrong PIN locks the profile for 15 minutes', async () => {
    row = child({ pinFailCount: 4 })
    const res = await run({ childId: 'kid1', pin: '1111' }, 'parent1')
    expect(res).toEqual({ ok: false, code: 'wrong_pin' })
    expect(update.mock.calls[0][0].data).toEqual({
      pinFailCount: 0,
      pinLockedUntil: new Date(NOW + 900_000),
    })
  })

  it('CP-03 a locked profile returns locked with retryAfterMs and never compares the PIN', async () => {
    row = child({ pinLockedUntil: new Date(NOW + 60_000) })
    const res = await run({ childId: 'kid1', pin: '0427' }, 'parent1')
    expect(res).toEqual({ ok: false, code: 'locked', retryAfterMs: 60_000 })
    expect(compare).not.toHaveBeenCalled()
    expect(update).not.toHaveBeenCalled()
  })

  it('CP-03 without a household session returns no_access and writes nothing', async () => {
    const res = await run({ childId: 'kid1', pin: '0427' }, null)
    expect(res).toEqual({ ok: false, code: 'no_access' })
    expect(update).not.toHaveBeenCalled()
    expect(compare).not.toHaveBeenCalled()
  })

  it('CP-03 a child of another household returns no_access and writes nothing', async () => {
    const res = await run({ childId: 'kid1', pin: '0427' }, 'parent2')
    expect(res).toEqual({ ok: false, code: 'no_access' })
    expect(update).not.toHaveBeenCalled()
    expect(compare).not.toHaveBeenCalled()
  })

  it('CP-03 a normal account (no parentId) or a missing profile returns no_access', async () => {
    row = child({ parentId: null })
    expect(await run({ childId: 'kid1', pin: '0427' }, 'parent1')).toEqual({
      ok: false,
      code: 'no_access',
    })
    row = null
    expect(await run({ childId: 'ghost', pin: '0427' }, 'parent1')).toEqual({
      ok: false,
      code: 'no_access',
    })
    expect(update).not.toHaveBeenCalled()
  })

  it('CP-03 a non-string childId returns no_access without querying', async () => {
    const res = await run({ childId: { not: '' }, pin: '0427' }, 'parent1')
    expect(res).toEqual({ ok: false, code: 'no_access' })
    expect(findUnique).not.toHaveBeenCalled()
  })
})
