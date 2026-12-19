import bcrypt from 'bcryptjs'
import { prisma } from '@typing-adventure/db'
import { isPinLocked, isValidPin, nextPinFailure } from './child-profile'

export type ChildPinCode = 'no_access' | 'locked' | 'wrong_pin'

export interface ChildPinUser {
  id: string
  name: string | null
  image: string
  parentId: string
}

export type ChildPinResult =
  | { ok: true; user: ChildPinUser }
  | { ok: false; code: 'no_access' | 'wrong_pin' }
  | { ok: false; code: 'locked'; retryAfterMs: number }

export interface ChildPinInput {
  childId?: unknown
  pin?: unknown
}

type ChildAuthDb = { user: Pick<typeof prisma.user, 'findUnique' | 'update'> }

export function householdIdOf(
  sessionUser: { id: string; parentId?: string | null } | null | undefined,
): string | null {
  if (!sessionUser?.id) return null
  return sessionUser.parentId ?? sessionUser.id
}

export async function authorizeChildPin(
  input: ChildPinInput,
  household: string | null,
  now: number,
  db: ChildAuthDb = prisma,
): Promise<ChildPinResult> {
  const { childId, pin } = input
  if (!household || typeof childId !== 'string' || childId.length === 0) {
    return { ok: false, code: 'no_access' }
  }

  const child = await db.user.findUnique({
    where: { id: childId },
    select: {
      id: true,
      name: true,
      avatar: true,
      parentId: true,
      pinHash: true,
      pinFailCount: true,
      pinLockedUntil: true,
    },
  })
  if (!child?.parentId || child.parentId !== household) {
    return { ok: false, code: 'no_access' }
  }

  const lockedUntil = child.pinLockedUntil ? child.pinLockedUntil.getTime() : null
  if (lockedUntil !== null && isPinLocked(lockedUntil, now)) {
    return { ok: false, code: 'locked', retryAfterMs: lockedUntil - now }
  }

  const valid =
    isValidPin(pin) && child.pinHash !== null && (await bcrypt.compare(pin, child.pinHash))

  if (!valid) {
    const failure = nextPinFailure(child.pinFailCount, now)
    await db.user.update({
      where: { id: child.id },
      data: {
        pinFailCount: failure.failCount,
        pinLockedUntil: failure.lockedUntil === null ? null : new Date(failure.lockedUntil),
      },
    })
    return { ok: false, code: 'wrong_pin' }
  }

  await db.user.update({
    where: { id: child.id },
    data: { pinFailCount: 0, pinLockedUntil: null },
  })
  return {
    ok: true,
    user: { id: child.id, name: child.name, image: child.avatar, parentId: child.parentId },
  }
}
