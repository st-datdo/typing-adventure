import { prisma } from '@typing-adventure/db'
import { requireAdmin } from '@/lib/admin-guard'
import { ok, err } from '@/lib/api-response'
import {
  countActiveUsers,
  countDailyNewUsers,
  findDailySessionStats,
} from '@/lib/admin-stats-query'

function daysAgo(n: number): Date {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - n)
  return d
}

/** Build a complete date range with labels, filling gaps with zeros */
function fillDateRange(
  days: number,
  dataMap: Map<string, number>,
): { date: string; count: number }[] {
  return Array.from({ length: days }, (_, i) => {
    const d = daysAgo(days - 1 - i)
    const label = d.toISOString().slice(0, 10)
    return { date: label, count: dataMap.get(label) ?? 0 }
  })
}

export async function GET(request: Request) {
  const { error } = await requireAdmin()
  if (error) return error

  const url = new URL(request.url)
  const period = parseInt(url.searchParams.get('days') ?? '30', 10)
  const days = Math.min(Math.max(period, 7), 90)

  try {
    const todayStart = daysAgo(0)
    const weekAgo = daysAgo(7)
    const monthAgo = daysAgo(30)
    const rangeStart = daysAgo(days - 1)
    const lastDay = todayStart.toISOString().slice(0, 10)

    // Core counts + DAU/WAU/MAU + trend data — all in parallel
    const [
      totalUsers,
      totalSessions,
      sessionsToday,
      avgWpmResult,
      activeUsers,
      activeRooms,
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
      prisma.raceRoom.findMany({
        where: { status: { in: ['WAITING', 'COUNTDOWN', 'RACING'] } },
        select: {
          id: true,
          code: true,
          status: true,
          level: true,
          maxPlayers: true,
          createdAt: true,
          _count: { select: { results: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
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
    const wpmTrend = Array.from({ length: days }, (_, i) => {
      const d = daysAgo(days - 1 - i)
      const label = d.toISOString().slice(0, 10)
      const entry = wpmSumMap.get(label)
      return {
        date: label,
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
      dailySessions: fillDateRange(days, sessionCountMap),
      userGrowth: fillDateRange(days, userCountMap),
      wpmTrend,
      topWordPacks: topWordPacks.map((wp) => ({
        gameMode: wp.gameMode,
        count: wp._count.id,
      })),
      activeRooms: activeRooms.map((r) => ({
        id: r.id,
        code: r.code,
        status: r.status,
        level: r.level,
        maxPlayers: r.maxPlayers,
        playerCount: r._count.results,
        createdAt: r.createdAt,
      })),
    })
  } catch {
    return err('Failed to fetch admin stats', 500)
  }
}
