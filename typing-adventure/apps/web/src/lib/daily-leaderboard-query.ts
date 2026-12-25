import { prisma, Prisma } from '@typing-adventure/db'

interface DailyRankingFilter {
  dayKeys: string[]
  ageGroup?: string
  userIds?: string[]
  viewerId: string
  limit: number
}

export interface DailyRankingRow {
  rank: number
  userId: string
  name: string | null
  avatar: string
  score: number
  wpm: number
  accuracySum: number
  days: number
}

export async function findDailyRanking({
  dayKeys,
  ageGroup,
  userIds,
  viewerId,
  limit,
}: DailyRankingFilter): Promise<DailyRankingRow[]> {
  if (userIds?.length === 0) return []

  const conditions = [Prisma.sql`"dayKey" IN (${Prisma.join(dayKeys)})`]
  if (ageGroup) conditions.push(Prisma.sql`"ageGroup" = ${ageGroup}`)
  if (userIds) conditions.push(Prisma.sql`"userId" IN (${Prisma.join(userIds)})`)

  const visible = userIds
    ? Prisma.empty
    : Prisma.sql`
      WHERE u."id" = ${viewerId}
        OR (u."settings" -> 'hideFromLeaderboard') IS DISTINCT FROM 'true'::jsonb`

  return prisma.$queryRaw<DailyRankingRow[]>`
    WITH totals AS (
      SELECT
        "userId",
        SUM("score")::float8 AS "score",
        MAX("wpm") AS "wpm",
        SUM("accuracy")::int AS "accuracySum",
        COUNT(*)::int AS "days"
      FROM "DailyChallengeResult"
      WHERE ${Prisma.join(conditions, ' AND ')}
      GROUP BY "userId"
    ),
    ranked AS (
      SELECT
        (ROW_NUMBER() OVER (
          ORDER BY t."score" DESC, t."days" DESC, t."userId" COLLATE "C" ASC
        ))::int AS "rank",
        t."userId", u."name", u."avatar", t."score", t."wpm", t."accuracySum", t."days"
      FROM totals t
      JOIN "User" u ON u."id" = t."userId"
      ${visible}
    )
    SELECT "rank", "userId", "name", "avatar", "score", "wpm", "accuracySum", "days"
    FROM ranked
    WHERE "rank" <= ${limit} OR "userId" = ${viewerId}
    ORDER BY "rank" ASC
  `
}
