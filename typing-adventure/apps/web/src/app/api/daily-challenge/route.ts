import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma } from '@typing-adventure/db'
import {
  checkSessionPlausibility,
  getDailyText,
  replayDailyRun,
} from '@typing-adventure/game-engine'
import { getSessionUser } from '@/lib/auth'
import { ok, err, unauthorized, tooManyRequests } from '@/lib/api-response'
import {
  DAILY_ALREADY_PLAYED,
  DAILY_RUN_IMPLAUSIBLE,
  DAILY_RUN_INCOMPLETE,
  DAILY_RUN_TIME_MISMATCH,
  DAILY_RUN_TOO_LONG,
  DAILY_TICKET_INVALID,
} from '@/lib/daily-challenge-errors'
import { verifyDailyTicket } from '@/lib/daily-ticket'
import { createRateLimiter } from '@/lib/rate-limit'

const dailyLimiter = createRateLimiter({ limit: 10, windowMs: 60 * 1000 })

const AGE_GROUPS = ['little', 'kid', 'big'] as const

const submitSchema = z.object({
  ticket: z.string().min(1).max(1000),
  keys: z
    .array(z.object({ k: z.string().length(1), t: z.number().finite().min(0) }))
    .min(1)
    .max(1000, DAILY_RUN_TOO_LONG),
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

  const { ticket, keys } = parsed.data
  const now = Date.now()

  try {
    const issued = verifyDailyTicket(ticket, user.id, now)
    if (!issued) return err(DAILY_TICKET_INVALID)
    if (keys[keys.length - 1].t - keys[0].t > now - issued.issuedAt) {
      return err(DAILY_RUN_TIME_MISMATCH)
    }

    const { dayKey } = issued
    const result = replayDailyRun(getDailyText(dayKey), keys)
    if (!result) return err(DAILY_RUN_INCOMPLETE)
    if (checkSessionPlausibility(result) !== null) return err(DAILY_RUN_IMPLAUSIBLE)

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
    if (isUniqueViolation(e)) return err(DAILY_ALREADY_PLAYED, 409)
    return err('Failed to save daily result', 500)
  }
}
