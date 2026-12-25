import { prisma } from '@typing-adventure/db'
import { getDayStart, getRecentDayKeys } from '@typing-adventure/game-engine'
import { requireAdmin } from '@/lib/admin-guard'
import { ok, err } from '@/lib/api-response'
import {
  countActiveUsers,
  countDailyNewUsers,
  findDailySessionStats,
} from '@/lib/admin-stats-query'
import { readActiveRooms } from '@/lib/multiplayer/active-rooms'

/** Label every day key, filling gaps with zeros */
function fillDateRange(
  dayKeys: string[],
  dataMap: Map<string, number>,
): { date: string; count: number }[] {
  return dayKeys.map((date) => ({ date, count: dataMap.get(date) ?? 0 }))
}

export async function GET(request: Request) {
  const { error } = await requireAdmin()
  if (error) return error

  const url = new URL(request.url)
  const period = parseInt(url.searchParams.get('days') ?? '30', 10)
  const days = Math.min(Math.max(period, 7), 90)

  try {
    const now = new Date()
    const todayStart = getDayStart(now)
    const weekAgo = getDayStart(now, 7)
    const monthAgo = getDayStart(now, 30)
    const rangeStart = getDayStart(now, days - 1)
    const dayKeys = getRecentDayKeys(now, days)
    const lastDay = dayKeys[dayKeys.length - 1]

    // Core counts + DAU/WAU/MAU + trend data — all in parallel
    const [
      totalUsers,
      totalSessions,
      sessionsToday,
      avgWpmResult,
      activeUsers,
      dailySessionStats,
      dailyNewUsers,
      topWordPacks,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.gameSession.count(),
      prisma.gameSession.count({
        where: { createdAt: { gte: todayStart } },
      }),
      prisma.gameSession.aggregate({ _avg: { wpm: true } }),
      countActiveUsers({ todayStart, weekAgo, monthAgo }),
      findDailySessionStats({ rangeStart, lastDay }),
      countDailyNewUsers({ rangeStart, lastDay }),
      prisma.gameSession.groupBy({
        by: ['gameMode'],
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 10,
      }),
    ])

    const sessionCountMap = new Map(dailySessionStats.map((d) => [d.date, d.count]))
    const wpmSumMap = new Map(dailySessionStats.map((d) => [d.date, d]))
    const userCountMap = new Map(dailyNewUsers.map((d) => [d.date, d.count]))

    // Build WPM trend
    const wpmTrend = dayKeys.map((date) => {
      const entry = wpmSumMap.get(date)
      return {
        date,
        avgWpm: entry ? Math.round(entry.wpmTotal / entry.count) : 0,
      }
    })

    return ok({
      totalUsers,
      totalSessions,
      sessionsToday,
      avgWpm: Math.round(avgWpmResult._avg.wpm ?? 0),
      dau: activeUsers.dau,
      wau: activeUsers.wau,
      mau: activeUsers.mau,
      dailySessions: fillDateRange(dayKeys, sessionCountMap),
      userGrowth: fillDateRange(dayKeys, userCountMap),
      wpmTrend,
      topWordPacks: topWordPacks.map((wp) => ({
        gameMode: wp.gameMode,
        count: wp._count.id,
      })),
      activeRooms: readActiveRooms(),
    })
  } catch {
    return err('Failed to fetch admin stats', 500)
  }
}
