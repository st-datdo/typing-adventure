import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma } from '@typing-adventure/db'
import {
  checkSessionPlausibility,
  getDailyKey,
  getDailyText,
  replayDailyRun,
} from '@typing-adventure/game-engine'
import { getSessionUser } from '@/lib/auth'
import { ok, err, unauthorized, tooManyRequests } from '@/lib/api-response'
import { createRateLimiter } from '@/lib/rate-limit'

const dailyLimiter = createRateLimiter({ limit: 10, windowMs: 60 * 1000 })

const AGE_GROUPS = ['little', 'kid', 'big'] as const

const submitSchema = z.object({
  keys: z
    .array(z.object({ k: z.string().length(1), t: z.number().finite().min(0) }))
    .min(1)
    .max(1000),
})

function readAgeGroup(settings: unknown): string {
  const value = (settings as Record<string, unknown> | null)?.ageGroup
  return typeof value === 'string' && (AGE_GROUPS as readonly string[]).includes(value)
    ? value
    : 'big'
}

function isUniqueViolation(e: unknown): boolean {
  return typeof e === 'object' && e !== null && (e as { code?: unknown }).code === 'P2002'
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser()
  if (!user) return unauthorized()

  const rl = dailyLimiter.check(user.id)
  if (!rl.allowed) return tooManyRequests(rl.retryAfterMs)

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return err('Invalid JSON body')
  }

  const parsed = submitSchema.safeParse(body)
  if (!parsed.success) {
    return err(parsed.error.errors[0].message)
  }

  const dayKey = getDailyKey(new Date())
  const result = replayDailyRun(getDailyText(dayKey), parsed.data.keys)
  if (!result) return err('Run does not complete today challenge')
  if (checkSessionPlausibility(result) !== null) return err('Implausible session result')

  try {
    const profile = await prisma.user.findUnique({
      where: { id: user.id },
      select: { settings: true },
    })

    await prisma.dailyChallengeResult.create({
      data: {
        userId: user.id,
        dayKey,
        ageGroup: readAgeGroup(profile?.settings),
        wpm: result.wpm,
        accuracy: result.accuracy,
        score: result.score,
        timeSeconds: result.timeSeconds,
      },
    })

    return ok({
      dayKey,
      wpm: result.wpm,
      accuracy: result.accuracy,
      score: result.score,
      timeSeconds: result.timeSeconds,
    })
  } catch (e) {
    if (isUniqueViolation(e)) return err('Already played today', 409)
    return err('Failed to save daily result', 500)
  }
}
