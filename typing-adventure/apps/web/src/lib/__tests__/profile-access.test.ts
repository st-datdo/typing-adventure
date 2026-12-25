import { beforeEach, describe, expect, it, vi } from 'vitest'
import { canViewFullProfile } from '../profile-access'

interface FriendshipRow {
  initiatorId: string
  receiverId: string
  status: string
}

interface FriendshipWhere {
  status: string
  OR: { initiatorId: string; receiverId: string }[]
}

const PARENT_OF: Record<string, string | null> = {
  mom: null,
  kid: 'mom',
  sibling: 'mom',
  otherMom: null,
  otherKid: 'otherMom',
}

let friendships: FriendshipRow[] = []

const { findUnique, findFirst } = vi.hoisted(() => ({ findUnique: vi.fn(), findFirst: vi.fn() }))

vi.mock('@typing-adventure/db', () => ({
  prisma: { user: { findUnique }, friendship: { findFirst } },
}))

const viewer = (id: string) => ({ id, parentId: PARENT_OF[id] ?? null })

beforeEach(() => {
  friendships = []
  findUnique.mockReset().mockImplementation(async ({ where }: { where: { id: string } }) => {
    return where.id in PARENT_OF ? { id: where.id, parentId: PARENT_OF[where.id] } : null
  })
  findFirst.mockReset().mockImplementation(async ({ where }: { where: FriendshipWhere }) => {
    const found = friendships.find(
      (f) =>
        f.status === where.status &&
        where.OR.some((o) => o.initiatorId === f.initiatorId && o.receiverId === f.receiverId),
    )
    return found ? { id: 'f1' } : null
  })
})

describe('AC-02 canViewFullProfile', () => {
  it('refuses a guest without a query', async () => {
    expect(await canViewFullProfile(null, 'kid')).toBe(false)
    expect(findUnique).not.toHaveBeenCalled()
    expect(findFirst).not.toHaveBeenCalled()
  })

  it('allows the owner without a query', async () => {
    expect(await canViewFullProfile(viewer('kid'), 'kid')).toBe(true)
    expect(findUnique).not.toHaveBeenCalled()
    expect(findFirst).not.toHaveBeenCalled()
  })

  it.each([
    ['a parent to their child', 'mom', 'kid'],
    ['a child to their parent', 'kid', 'mom'],
    ['a sibling', 'sibling', 'kid'],
  ])('allows %s', async (_label, from, to) => {
    expect(await canViewFullProfile(viewer(from), to)).toBe(true)
  })

  it.each([
    ['a parent of another family', 'otherMom', 'kid'],
    ['a child of another family', 'otherKid', 'kid'],
    ['a stranger to a parent', 'otherMom', 'mom'],
  ])('refuses %s', async (_label, from, to) => {
    expect(await canViewFullProfile(viewer(from), to)).toBe(false)
  })

  it.each([
    ['otherMom', 'mom'],
    ['mom', 'otherMom'],
  ])('allows an accepted friend when %s invited %s', async (initiatorId, receiverId) => {
    friendships = [{ initiatorId, receiverId, status: 'ACCEPTED' }]
    expect(await canViewFullProfile(viewer('otherMom'), 'mom')).toBe(true)
  })

  it.each(['PENDING', 'BLOCKED'])('refuses a %s friendship in both directions', async (status) => {
    friendships = [{ initiatorId: 'otherMom', receiverId: 'mom', status }]
    expect(await canViewFullProfile(viewer('otherMom'), 'mom')).toBe(false)
    expect(await canViewFullProfile(viewer('mom'), 'otherMom')).toBe(false)
  })

  it('does not extend a friendship to the family of the friend', async () => {
    friendships = [{ initiatorId: 'otherMom', receiverId: 'mom', status: 'ACCEPTED' }]
    expect(await canViewFullProfile(viewer('otherMom'), 'kid')).toBe(false)
  })

  it('refuses a user that does not exist', async () => {
    expect(await canViewFullProfile(viewer('mom'), 'ghost')).toBe(false)
    expect(findFirst).not.toHaveBeenCalled()
  })
})
