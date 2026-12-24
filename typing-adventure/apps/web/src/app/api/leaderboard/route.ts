import { NextRequest } from 'next/server'
import { z } from 'zod'
import { ok, err } from '@/lib/api-response'
import { countRankedUsers, findBestSessions } from '@/lib/leaderboard-query'
import { maskName } from '@/lib/mask-name'

const querySchema = z.object({
  mode: z.enum(['classic', 'lesson', 'timeAttack', 'challenge']).default('classic'),
  level: z.enum(['easy', 'medium', 'hard']).default('medium'),
  period: z.enum(['all', 'weekly', 'daily']).default('all'),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
})

function getPeriodStart(period: 'all' | 'weekly' | 'daily'): Date | null {
  if (period === 'all') return null
  const now = new Date()
  if (period === 'daily') {
    now.setHours(0, 0, 0, 0)
    return now
  }
  // weekly: start of current week (Monday)
  const day = now.getDay()
  const diff = day === 0 ? 6 : day - 1
  now.setDate(now.getDate() - diff)
  now.setHours(0, 0, 0, 0)
  return now
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url)
  const raw = Object.fromEntries(url.searchParams)
  const parsed = querySchema.safeParse(raw)
  if (!parsed.success) {
    return err(parsed.error.errors[0].message)
  }

  const { mode, level, period, limit, offset } = parsed.data
  const periodStart = getPeriodStart(period)

  try {
    const [sessions, total] = await Promise.all([
      findBestSessions({ mode, level, periodStart, limit, offset }),
      countRankedUsers({ mode, level, periodStart }),
    ])

    const leaderboard = sessions.map((s, i) => ({
      rank: offset + i + 1,
      userId: s.userId,
      name: maskName(s.name),
      avatar: s.avatar,
      wpm: s.wpm,
      accuracy: s.accuracy,
      score: s.score,
    }))

    return ok(leaderboard, { total, page: Math.floor(offset / limit) + 1, limit })
  } catch {
    return err('Failed to fetch leaderboard', 500)
  }
}
