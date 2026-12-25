import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { prisma } from '@typing-adventure/db'
import { resolveGoogleUser } from '@/lib/google-account'

const runId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const domain = `${runId}.int.test`
const mail = (name: string) => `${name}@${domain}`
const google = (name: string, email = mail(name)) => ({
  providerAccountId: `g-${runId}-${name}`,
  email,
  emailVerified: true,
  name: 'Mai',
})

const ownUsers = { email: { endsWith: `@${domain}`, mode: 'insensitive' as const } }
const cleanup = () => prisma.user.deleteMany({ where: ownUsers })

beforeAll(async () => {
  const rows = await prisma.$queryRaw<{ schema: string }[]>`select current_schema() as schema`
  expect(rows[0].schema).toMatch(/^wt_[a-z0-9_]+$/)
})

afterEach(cleanup)

afterAll(async () => {
  await prisma.$disconnect()
})

describe('resolveGoogleUser on a real database', () => {
  it('AC-02: creates one user with one record, then reuses it untouched', async () => {
    const first = await resolveGoogleUser(google('mai'))
    if (!first.ok) throw new Error(first.code)
    await prisma.user.update({
      where: { id: first.user.id },
      data: { name: 'Bé Mai', avatar: '🦊' },
    })

    const second = await resolveGoogleUser({ ...google('mai'), name: 'Other' })
    expect(second).toMatchObject({
      ok: true,
      user: { id: first.user.id, name: 'Bé Mai', avatar: '🦊' },
    })

    const rows = await prisma.user.findMany({ where: ownUsers, include: { records: true } })
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      provider: 'google',
      providerAccountId: google('mai').providerAccountId,
      email: mail('mai'),
      parentId: null,
    })
    expect(rows[0].records).not.toBeNull()
  })

  it('AC-02: parallel first sign-ins end with one user and one record', async () => {
    const results = await Promise.all(
      Array.from({ length: 5 }, () => resolveGoogleUser(google('para'))),
    )
    const ids = results.map((r) => (r.ok ? r.user.id : r.code))
    expect(new Set(ids).size).toBe(1)
    expect(await prisma.user.count({ where: ownUsers })).toBe(1)
    expect(await prisma.userRecord.count({ where: { user: ownUsers } })).toBe(1)
  })

  it('AC-05: an email used by a password account in other letter case is refused', async () => {
    const before = await prisma.user.create({
      data: { email: mail('LAN'), name: 'Lan', passwordHash: 'hash' },
    })
    expect(await resolveGoogleUser(google('lan'))).toEqual({
      ok: false,
      code: 'GoogleEmailTaken',
    })
    expect(await prisma.user.findUnique({ where: { id: before.id } })).toEqual(before)
    expect(await prisma.user.count({ where: ownUsers })).toBe(1)
  })

  it('AC-05: an underscore in the email is not a wildcard but still matches itself', async () => {
    await prisma.user.create({ data: { email: mail('aXb'), passwordHash: 'hash' } })
    expect(await resolveGoogleUser(google('a_b'))).toMatchObject({ ok: true })

    await prisma.user.create({ data: { email: mail('C_D'), passwordHash: 'hash' } })
    expect(await resolveGoogleUser(google('c_d'))).toEqual({
      ok: false,
      code: 'GoogleEmailTaken',
    })
  })
})
