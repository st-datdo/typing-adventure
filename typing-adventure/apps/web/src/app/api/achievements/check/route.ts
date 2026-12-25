import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma } from '@typing-adventure/db'
import { checkAchievements } from '@typing-adventure/game-engine'
import { getSessionUser } from '@/lib/auth'
import { ok, err, unauthorized, tooManyRequests } from '@/lib/api-response'
import { createRateLimiter } from '@/lib/rate-limit'
import { loadAchievementEvidence } from '@/lib/achievement-evidence'

const checkLimiter = createRateLimiter({ limit: 60, windowMs: 60 * 1000 })

const checkSchema = z.object({
  goalStreak: z.number().int().min(0).max(3650).default(0),
})

export async function POST(req: NextRequest) {
  const user = await getSessionUser()
  if (!user) return unauthorized()

  const rl = checkLimiter.check(user.id)
  if (!rl.allowed) return tooManyRequests(rl.retryAfterMs)

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return err('Invalid JSON body')
  }
  const parsed = checkSchema.safeParse(body)
  if (!parsed.success) return err(parsed.error.errors[0].message)

  try {
    const unlocked = await prisma.userAchievement.findMany({
      where: { userId: user.id },
      select: { achievementId: true },
    })
    const unlockedIds = unlocked.map((u) => u.achievementId)

    const { records, history } = await loadAchievementEvidence(
      user.id,
      parsed.data.goalStreak,
      unlockedIds,
    )

    const newUnlocks = checkAchievements(records, history, unlockedIds)

    if (newUnlocks.length > 0) {
      await prisma.userAchievement.createMany({
        data: newUnlocks.map((achievementId) => ({ userId: user.id, achievementId })),
        skipDuplicates: true,
      })
    }

    return ok({ newUnlocks })
  } catch {
    return err('Failed to check achievements', 500)
  }
}
