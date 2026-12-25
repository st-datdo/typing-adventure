import { prisma, Prisma } from '@typing-adventure/db'
import { DAILY_TZ_OFFSET_MINUTES, getDayKeyStart } from '@typing-adventure/game-engine'

interface DayRange {
  rangeStart: Date
  lastDay: string
}

interface DailyCount {
  date: string
  count: number
}

interface ActiveUsers {
  dau: number
  wau: number
  mau: number
}

const DAY_MS = 24 * 60 * 60 * 1000

const utcTimestamp = (date: Date) => Prisma.sql`CAST(${date.toISOString()}::text AS timestamp)`

const vietnamDay = Prisma.sql`to_char("createdAt" + make_interval(mins => ${DAILY_TZ_OFFSET_MINUTES}::int), 'YYYY-MM-DD')`

function inRange({ rangeStart, lastDay }: DayRange): Prisma.Sql {
  const end = new Date(getDayKeyStart(lastDay).getTime() + DAY_MS)
  return Prisma.sql`"createdAt" >= ${utcTimestamp(rangeStart)} AND "createdAt" < ${utcTimestamp(end)}`
}

export async function findDailySessionStats(
  range: DayRange,
): Promise<(DailyCount & { wpmTotal: number })[]> {
  return prisma.$queryRaw<(DailyCount & { wpmTotal: number })[]>`
    SELECT ${vietnamDay} AS "date",
      COUNT(*)::int AS "count",
      SUM("wpm")::float8 AS "wpmTotal"
    FROM "GameSession"
    WHERE ${inRange(range)}
    GROUP BY 1
  `
}

export async function countDailyNewUsers(range: DayRange): Promise<DailyCount[]> {
  return prisma.$queryRaw<DailyCount[]>`
    SELECT ${vietnamDay} AS "date", COUNT(*)::int AS "count"
    FROM "User"
    WHERE ${inRange(range)}
    GROUP BY 1
  `
}

export async function countActiveUsers({
  todayStart,
  weekAgo,
  monthAgo,
}: {
  todayStart: Date
  weekAgo: Date
  monthAgo: Date
}): Promise<ActiveUsers> {
  const [row] = await prisma.$queryRaw<ActiveUsers[]>`
    SELECT
      (COUNT(DISTINCT "userId") FILTER (WHERE "createdAt" >= ${utcTimestamp(todayStart)}))::int AS "dau",
      (COUNT(DISTINCT "userId") FILTER (WHERE "createdAt" >= ${utcTimestamp(weekAgo)}))::int AS "wau",
      COUNT(DISTINCT "userId")::int AS "mau"
    FROM "GameSession"
    WHERE "createdAt" >= ${utcTimestamp(monthAgo)}
  `
  return row
}
