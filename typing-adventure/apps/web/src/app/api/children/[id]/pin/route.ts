import { NextRequest } from 'next/server'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import { prisma } from '@typing-adventure/db'
import { getSessionUser } from '@/lib/auth'
import { isValidPin } from '@/lib/child-profile'
import { ok, err, unauthorized, tooManyRequests } from '@/lib/api-response'

const PIN_HASH_ROUNDS = 10
const PASSWORD_FAIL_LIMIT = 5
const PASSWORD_FAIL_WINDOW_MS = 15 * 60 * 1000

interface FailureBucket {
  count: number
  resetAt: number
}

const passwordFailures = new Map<string, FailureBucket>()

function reservePasswordAttempt(userId: string, now: number): FailureBucket | number {
  let bucket = passwordFailures.get(userId)
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + PASSWORD_FAIL_WINDOW_MS }
    passwordFailures.set(userId, bucket)
  }
  if (bucket.count >= PASSWORD_FAIL_LIMIT) return bucket.resetAt - now
  bucket.count += 1
  return bucket
}

function refundPasswordAttempt(userId: string, bucket: FailureBucket): void {
  bucket.count = Math.max(0, bucket.count - 1)
  if (bucket.count === 0 && passwordFailures.get(userId) === bucket) passwordFailures.delete(userId)
}

const resetPinSchema = z.object({
  pin: z.string().refine(isValidPin, 'Invalid PIN'),
  password: z.string().max(100).optional(),
})

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const sessionUser = await getSessionUser()
  if (!sessionUser) return unauthorized()
  if (sessionUser.parentId) return err('Only a parent account can reset a PIN', 403)

  const { id } = await params

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return err('Invalid JSON body')
  }
  const parsed = resetPinSchema.safeParse(body)
  if (!parsed.success) return err(parsed.error.errors[0].message)

  try {
    const child = await prisma.user.findUnique({
      where: { id },
      select: { id: true, parentId: true },
    })
    if (!child || child.parentId !== sessionUser.id) return err('Child profile not found', 404)

    const parent = await prisma.user.findUnique({
      where: { id: sessionUser.id },
      select: { passwordHash: true },
    })
    if (parent?.passwordHash) {
      const attempt = reservePasswordAttempt(sessionUser.id, Date.now())
      if (typeof attempt === 'number') return tooManyRequests(attempt)
      const password = parsed.data.password
      let valid = false
      try {
        valid = !!password && (await bcrypt.compare(password, parent.passwordHash))
      } finally {
        if (valid) refundPasswordAttempt(sessionUser.id, attempt)
      }
      if (!valid) return err('Wrong password', 403)
    }

    const pinHash = await bcrypt.hash(parsed.data.pin, PIN_HASH_ROUNDS)
    await prisma.user.update({
      where: { id: child.id },
      data: { pinHash, pinFailCount: 0, pinLockedUntil: null },
    })
    return ok({ id: child.id })
  } catch {
    return err('Failed to reset PIN', 500)
  }
}
