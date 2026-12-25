import { describe, expect, it, vi } from 'vitest'
import { checkAdminAccess, resolveAdminView, type AdminCheck } from '../admin-access'
import type { getProfile } from '../api/users'

type ProfileResponse = Awaited<ReturnType<typeof getProfile>>

const profile = (role: string): ProfileResponse => ({
  success: true,
  data: {
    id: 'u1',
    name: 'An',
    email: 'an@x.io',
    avatar: '🐼',
    settings: {},
    role,
    createdAt: '2026-01-01T00:00:00.000Z',
    records: null,
  },
})

describe('checkAdminAccess', () => {
  it.each([
    ['ADMIN', 'admin'],
    ['USER', 'denied'],
  ])('AC-04: role %s gives %s', async (role, result) => {
    const load = vi.fn(async () => profile(role))
    expect(await checkAdminAccess('u1', load)).toEqual({ userId: 'u1', result })
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('AC-06: a failed response gives error', async () => {
    const load = async (): Promise<ProfileResponse> => ({
      success: false,
      error: 'Server error (500)',
    })
    expect(await checkAdminAccess('u1', load)).toEqual({ userId: 'u1', result: 'error' })
  })

  it('AC-06: a response without data gives error', async () => {
    const load = async (): Promise<ProfileResponse> => ({ success: true })
    expect(await checkAdminAccess('u1', load)).toEqual({ userId: 'u1', result: 'error' })
  })

  it('AC-06: a rejected request gives error', async () => {
    const load = () => Promise.reject(new Error('offline'))
    expect(await checkAdminAccess('u1', load)).toEqual({ userId: 'u1', result: 'error' })
  })
})

describe('resolveAdminView', () => {
  const admin: AdminCheck = { userId: 'u1', result: 'admin' }

  it('AC-03: keeps the admin view while the session of the same user reloads', () => {
    expect(resolveAdminView({ status: 'loading', userId: 'u1', check: admin })).toBe('admin')
  })

  it('AC-03: ignores a check that belongs to another user', () => {
    expect(resolveAdminView({ status: 'authenticated', userId: 'u2', check: admin })).toBe(
      'loading',
    )
  })

  it('is loading until the check of a signed-in user arrives', () => {
    expect(resolveAdminView({ status: 'authenticated', userId: 'u1', check: null })).toBe('loading')
  })

  it.each(['admin', 'denied', 'error'] as const)('returns the check result %s', (result) => {
    expect(
      resolveAdminView({ status: 'authenticated', userId: 'u1', check: { userId: 'u1', result } }),
    ).toBe(result)
  })

  it('is loading while the first session request is pending', () => {
    expect(resolveAdminView({ status: 'loading', userId: undefined, check: null })).toBe('loading')
  })

  it('AC-04: is denied without a session, even with an old admin check', () => {
    expect(resolveAdminView({ status: 'unauthenticated', userId: undefined, check: null })).toBe(
      'denied',
    )
    expect(resolveAdminView({ status: 'unauthenticated', userId: undefined, check: admin })).toBe(
      'denied',
    )
  })
})
