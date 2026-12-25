import { prisma, Prisma } from '@typing-adventure/db'
import { DAILY_TZ_OFFSET_MINUTES, getDayKeyStart } from '@typing-adventure/game-engine'
import type { ReportDayRow } from '@typing-adventure/game-engine'

const DAY_MS = 24 * 60 * 60 * 1000

const utcTimestamp = (date: Date) => Prisma.sql`CAST(${date.toISOString()}::text AS timestamp)`

export async function findReportDays(
  userId: string,
  firstDay: string,
  lastDay: string,
): Promise<ReportDayRow[]> {
  const start = getDayKeyStart(firstDay)
  const end = new Date(getDayKeyStart(lastDay).getTime() + DAY_MS)
  return prisma.$queryRaw<ReportDayRow[]>`
    SELECT
      to_char("createdAt" + make_interval(mins => ${DAILY_TZ_OFFSET_MINUTES}::int), 'YYYY-MM-DD') AS "date",
      COUNT(*)::int AS "games",
      SUM("wpm")::float8 AS "wpmTotal",
      SUM("accuracy")::float8 AS "accuracyTotal"
    FROM "GameSession"
    WHERE "userId" = ${userId}
      AND "createdAt" >= ${utcTimestamp(start)}
      AND "createdAt" < ${utcTimestamp(end)}
    GROUP BY 1
  `
}
