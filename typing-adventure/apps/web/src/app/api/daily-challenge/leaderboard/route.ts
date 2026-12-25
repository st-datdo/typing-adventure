import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma } from '@typing-adventure/db'
import { getDailyKey, getWeekDayKeys } from '@typing-adventure/game-engine'
import { getSessionUser } from '@/lib/auth'
import { ok, err, unauthorized, tooManyRequests } from '@/lib/api-response'
import { findDailyRanking } from '@/lib/daily-leaderboard-query'
import { maskName } from '@/lib/mask-name'
import { createRateLimiter } from '@/lib/rate-limit'

const leaderboardLimiter = createRateLimiter({ limit: 30, windowMs: 60 * 1000 })

const querySchema = z.object({
  period: z.enum(['day', 'week']).default('day'),
  scope: z.enum(['global', 'friends']).default('global'),
  ageGroup: z.enum(['little', 'kid', 'big']).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
})

async function friendIds(userId: string): Promise<Set<string>> {
  const friendships = await prisma.friendship.findMany({
    where: { status: 'ACCEPTED', OR: [{ initiatorId: userId }, { receiverId: userId }] },
    select: { initiatorId: true, receiverId: true },
  })
  const ids = new Set<string>([userId])
  for (const f of friendships) {
    ids.add(f.initiatorId === userId ? f.receiverId : f.initiatorId)
  }
  return ids
}

export async function GET(req: NextRequest) {
  const user = await getSessionUser()
  if (!user) return unauthorized()

  const rl = leaderboardLimiter.check(user.id)
  if (!rl.allowed) return tooManyRequests(rl.retryAfterMs)

  const raw = Object.fromEntries(new URL(req.url).searchParams)
  const parsed = querySchema.safeParse(raw)
  if (!parsed.success) {
    return err(parsed.error.errors[0].message)
  }

  const { period, scope, ageGroup, limit } = parsed.data
  const dayKey = getDailyKey(new Date())
  const dayKeys = period === 'week' ? getWeekDayKeys(dayKey) : [dayKey]

  try {
    const userIds = scope === 'friends' ? [...(await friendIds(user.id))] : undefined
    const rows = await findDailyRanking({ dayKeys, ageGroup, userIds, viewerId: user.id, limit })

    const ranked = rows.map((r) => ({
      rank: r.rank,
      name: maskName(r.name),
      avatar: r.avatar,
      score: r.score,
      wpm: r.wpm,
      accuracy: Math.round(r.accuracySum / r.days),
      days: r.days,
      isMe: r.userId === user.id,
    }))

    return ok({
      dayKey,
      period,
      entries: ranked.filter((e) => e.rank <= limit),
      me: ranked.find((e) => e.isMe) ?? null,
    })
  } catch {
    return err('Failed to fetch daily leaderboard', 500)
  }
}
