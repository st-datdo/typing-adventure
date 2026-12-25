import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@typing-adventure/db', () => ({ prisma: {} }))

import { findGoogleUser, resolveGoogleUser } from '../google-account'

const findFirst = vi.fn()
const create = vi.fn()
const db = { user: { findFirst, create } } as unknown as NonNullable<
  Parameters<typeof resolveGoogleUser>[1]
>

const row = { id: 'u1', email: 'mai@example.com', name: 'Mai', avatar: '🧒', parentId: null }
const input = {
  providerAccountId: 'g1',
  email: '  Mai@Example.com ',
  emailVerified: true,
  name: 'Mai',
}
const uniqueError = Object.assign(new Error('Unique constraint failed'), { code: 'P2002' })

beforeEach(() => {
  findFirst.mockReset().mockResolvedValue(null)
  create.mockReset().mockResolvedValue(row)
})

describe('resolveGoogleUser', () => {
  it('AC-02: creates a user with a record and a normalized email', async () => {
    expect(await resolveGoogleUser(input, db)).toEqual({ ok: true, user: row })
    expect(create).toHaveBeenCalledTimes(1)
    expect(create.mock.calls[0][0].data).toEqual({
      email: 'mai@example.com',
      name: 'Mai',
      provider: 'google',
      providerAccountId: 'g1',
      records: { create: {} },
    })
  })

  it('AC-02: reuses a known account even when the email is no longer verified', async () => {
    findFirst.mockResolvedValueOnce(row)
    const result = await resolveGoogleUser({ ...input, emailVerified: false }, db)
    expect(result).toEqual({ ok: true, user: row })
    expect(findFirst).toHaveBeenCalledTimes(1)
    expect(findFirst.mock.calls[0][0].where).toEqual({
      provider: 'google',
      providerAccountId: 'g1',
    })
    expect(create).not.toHaveBeenCalled()
  })

  it('AC-02: P2002 from a parallel first sign-in returns the user that won', async () => {
    findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce(null).mockResolvedValueOnce(row)
    create.mockRejectedValueOnce(uniqueError)
    expect(await resolveGoogleUser(input, db)).toEqual({ ok: true, user: row })
  })

  it('AC-05: P2002 caused by another user is reported as a taken email', async () => {
    create.mockRejectedValueOnce(uniqueError)
    expect(await resolveGoogleUser(input, db)).toEqual({ ok: false, code: 'GoogleEmailTaken' })
  })

  it('rethrows other database errors', async () => {
    const failure = new Error('connection lost')
    create.mockRejectedValueOnce(failure)
    await expect(resolveGoogleUser(input, db)).rejects.toBe(failure)
  })

  it.each([
    ['emailVerified false', { emailVerified: false }],
    ['emailVerified undefined', { emailVerified: undefined }],
    ['emailVerified as a string', { emailVerified: 'true' }],
    ['email undefined', { email: undefined }],
    ['email null', { email: null }],
    ['email blank', { email: '  ' }],
  ])('AC-04: rejects a new account with %s', async (_label, patch) => {
    expect(await resolveGoogleUser({ ...input, ...patch }, db)).toEqual({
      ok: false,
      code: 'GoogleEmailUnverified',
    })
    expect(create).not.toHaveBeenCalled()
  })

  it('AC-05: rejects a taken email and escapes LIKE wildcards in the lookup', async () => {
    findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'other' })
    const result = await resolveGoogleUser({ ...input, email: 'a_b%c\\d@int.test' }, db)
    expect(result).toEqual({ ok: false, code: 'GoogleEmailTaken' })
    expect(findFirst.mock.calls[1][0].where).toEqual({
      email: { equals: 'a\\_b\\%c\\\\d@int.test', mode: 'insensitive' },
    })
    expect(create).not.toHaveBeenCalled()
  })
})

describe('findGoogleUser', () => {
  it('returns null for an unknown account', async () => {
    expect(await findGoogleUser('missing', db)).toBeNull()
  })
})
