import { NextRequest } from 'next/server'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import { prisma } from '@typing-adventure/db'
import { getSessionUser } from '@/lib/auth'
import { isValidPin } from '@/lib/child-profile'
import { createRateLimiter } from '@/lib/rate-limit'
import { ok, err, unauthorized, tooManyRequests } from '@/lib/api-response'

const PIN_HASH_ROUNDS = 10
const passwordLimiter = createRateLimiter({ limit: 5, windowMs: 15 * 60 * 1000 })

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
      const rl = passwordLimiter.check(sessionUser.id)
      if (!rl.allowed) return tooManyRequests(rl.retryAfterMs)
      const password = parsed.data.password
      const valid = !!password && (await bcrypt.compare(password, parent.passwordHash))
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
