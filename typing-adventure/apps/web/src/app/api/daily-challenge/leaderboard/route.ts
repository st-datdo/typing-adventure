import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma } from '@typing-adventure/db'
import { getDailyKey, getWeekDayKeys } from '@typing-adventure/game-engine'
import { getSessionUser } from '@/lib/auth'
import { ok, err, unauthorized, tooManyRequests } from '@/lib/api-response'
import { maskName } from '@/lib/mask-name'
import { createRateLimiter } from '@/lib/rate-limit'

const leaderboardLimiter = createRateLimiter({ limit: 30, windowMs: 60 * 1000 })

const querySchema = z.object({
  period: z.enum(['day', 'week']).default('day'),
  scope: z.enum(['global', 'friends']).default('global'),
  ageGroup: z.enum(['little', 'kid', 'big']).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
})

interface Aggregate {
  userId: string
  name: string | null
  avatar: string
  score: number
  wpm: number
  accuracySum: number
  days: number
}

function isHidden(settings: unknown): boolean {
  return (settings as Record<string, unknown> | null)?.hideFromLeaderboard === true
}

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
    const allowed = scope === 'friends' ? await friendIds(user.id) : null

    const rows = await prisma.dailyChallengeResult.findMany({
      where: {
        dayKey: { in: dayKeys },
        ...(ageGroup && { ageGroup }),
        ...(allowed && { userId: { in: [...allowed] } }),
      },
      select: {
        userId: true,
        score: true,
        wpm: true,
        accuracy: true,
        user: { select: { name: true, avatar: true, settings: true } },
      },
    })

    const byUser = new Map<string, Aggregate>()
    for (const r of rows) {
      if (allowed && !allowed.has(r.userId)) continue
      const hidden = isHidden(r.user.settings)
      if (!allowed && hidden && r.userId !== user.id) continue
      const agg = byUser.get(r.userId) ?? {
        userId: r.userId,
        name: r.user.name,
        avatar: r.user.avatar,
        score: 0,
        wpm: 0,
        accuracySum: 0,
        days: 0,
      }
      agg.score += r.score
      agg.wpm = Math.max(agg.wpm, r.wpm)
      agg.accuracySum += r.accuracy
      agg.days += 1
      byUser.set(r.userId, agg)
    }

    const ranked = [...byUser.values()]
      .sort(
        (a, b) =>
          b.score - a.score ||
          b.days - a.days ||
          (a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0),
      )
      .map((a, i) => ({
        rank: i + 1,
        name: maskName(a.name),
        avatar: a.avatar,
        score: a.score,
        wpm: a.wpm,
        accuracy: Math.round(a.accuracySum / a.days),
        days: a.days,
        isMe: a.userId === user.id,
      }))

    return ok({
      dayKey,
      period,
      entries: ranked.slice(0, limit),
      me: ranked.find((e) => e.isMe) ?? null,
    })
  } catch {
    return err('Failed to fetch daily leaderboard', 500)
  }
}
