import { prisma } from '@typing-adventure/db'
import { getDailyKey } from '@typing-adventure/game-engine'
import { getSessionUser } from '@/lib/auth'
import { ok, err, unauthorized, tooManyRequests } from '@/lib/api-response'
import { DAILY_ALREADY_PLAYED } from '@/lib/daily-challenge-errors'
import { issueDailyTicket } from '@/lib/daily-ticket'
import { createRateLimiter } from '@/lib/rate-limit'

const startLimiter = createRateLimiter({ limit: 10, windowMs: 60 * 1000 })

export async function POST() {
  const user = await getSessionUser()
  if (!user) return unauthorized()

  const rl = startLimiter.check(user.id)
  if (!rl.allowed) return tooManyRequests(rl.retryAfterMs)

  const dayKey = getDailyKey(new Date())

  try {
    const played = await prisma.dailyChallengeResult.findUnique({
      where: { userId_dayKey: { userId: user.id, dayKey } },
      select: { id: true },
    })
    if (played) return err(DAILY_ALREADY_PLAYED, 409)

    const ticket = issueDailyTicket({ userId: user.id, dayKey, issuedAt: Date.now() })
    return ok({ dayKey, ticket })
  } catch {
    return err('Failed to start daily challenge', 500)
  }
}
