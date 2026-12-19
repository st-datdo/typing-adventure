import bcrypt from 'bcryptjs'
import { prisma } from '@typing-adventure/db'
import { PIN_LOCK_MS, isPinLocked, isValidPin, nextPinFailure } from './child-profile'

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

interface ChildRow {
  id: string
  name: string | null
  avatar: string
  parentId: string | null
  pinHash: string | null
  pinFailCount: number
  pinLockedUntil: Date | null
}

const MAX_FAILURE_WRITE_TRIES = 5
const MAX_QUEUED_ATTEMPTS = 10
const BUSY_RETRY_MS = 5_000
const NO_ACCESS: ChildPinResult = { ok: false, code: 'no_access' }

interface AttemptQueue {
  tail: Promise<unknown>
  size: number
}

const attemptQueues = new Map<string, AttemptQueue>()

async function serializeAttempt(
  childId: string,
  run: () => Promise<ChildPinResult>,
): Promise<ChildPinResult> {
  const queue = attemptQueues.get(childId) ?? { tail: Promise.resolve(), size: 0 }
  if (queue.size >= MAX_QUEUED_ATTEMPTS) {
    return { ok: false, code: 'locked', retryAfterMs: BUSY_RETRY_MS }
  }
  queue.size += 1
  attemptQueues.set(childId, queue)
  const result = queue.tail.then(run)
  queue.tail = result.catch(() => undefined)
  try {
    return await result
  } finally {
    queue.size -= 1
    if (queue.size === 0 && attemptQueues.get(childId) === queue) attemptQueues.delete(childId)
  }
}

export function householdIdOf(
  sessionUser: { id: string; parentId?: string | null } | null | undefined,
): string | null {
  if (!sessionUser?.id) return null
  return sessionUser.parentId ?? sessionUser.id
}

function readChild(db: ChildAuthDb, id: string): Promise<ChildRow | null> {
  return db.user.findUnique({
    where: { id },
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
}

function inHousehold(child: ChildRow | null, household: string): child is ChildRow {
  return !!child?.parentId && child.parentId === household
}

function lockedResult(child: ChildRow, now: number): ChildPinResult | null {
  const lockedUntil = child.pinLockedUntil ? child.pinLockedUntil.getTime() : null
  if (lockedUntil === null || !isPinLocked(lockedUntil, now)) return null
  return { ok: false, code: 'locked', retryAfterMs: lockedUntil - now }
}

function isWriteConflict(error: unknown): boolean {
  return (
    typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'P2025'
  )
}

async function recordFailure(
  db: ChildAuthDb,
  child: ChildRow,
  household: string,
  now: number,
): Promise<ChildPinResult> {
  let row = child
  for (let i = 0; i < MAX_FAILURE_WRITE_TRIES; i++) {
    const failure = nextPinFailure(row.pinFailCount, now)
    try {
      await db.user.update({
        where: { id: row.id, pinFailCount: row.pinFailCount, pinLockedUntil: row.pinLockedUntil },
        data: {
          pinFailCount: failure.failCount,
          pinLockedUntil: failure.lockedUntil === null ? null : new Date(failure.lockedUntil),
        },
      })
      return { ok: false, code: 'wrong_pin' }
    } catch (error) {
      if (!isWriteConflict(error)) throw error
    }
    const fresh = await readChild(db, row.id)
    if (!inHousehold(fresh, household)) return NO_ACCESS
    const locked = lockedResult(fresh, now)
    if (locked) return locked
    row = fresh
  }
  return { ok: false, code: 'locked', retryAfterMs: PIN_LOCK_MS }
}

async function recordSuccess(
  db: ChildAuthDb,
  child: ChildRow,
  household: string,
  now: number,
): Promise<ChildPinResult> {
  const fresh = await readChild(db, child.id)
  if (!inHousehold(fresh, household)) return NO_ACCESS
  const locked = lockedResult(fresh, now)
  if (locked) return locked
  await db.user.update({
    where: { id: fresh.id },
    data: { pinFailCount: 0, pinLockedUntil: null },
  })
  return {
    ok: true,
    user: { id: fresh.id, name: fresh.name, image: fresh.avatar, parentId: household },
  }
}

export async function authorizeChildPin(
  input: ChildPinInput,
  household: string | null,
  now: number,
  db: ChildAuthDb = prisma,
): Promise<ChildPinResult> {
  const { childId, pin } = input
  if (!household || typeof childId !== 'string' || childId.length === 0) return NO_ACCESS

  return serializeAttempt(childId, async () => {
    const child = await readChild(db, childId)
    if (!inHousehold(child, household)) return NO_ACCESS

    const locked = lockedResult(child, now)
    if (locked) return locked

    const valid =
      isValidPin(pin) && child.pinHash !== null && (await bcrypt.compare(pin, child.pinHash))

    return valid
      ? recordSuccess(db, child, household, now)
      : recordFailure(db, child, household, now)
  })
}
