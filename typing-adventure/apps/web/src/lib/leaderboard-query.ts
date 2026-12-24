import { prisma, Prisma } from '@typing-adventure/db'

interface RankedFilter {
  mode: string
  level: string
  periodStart?: Date | null
  userIds?: string[]
}

export interface BestSession {
  userId: string
  name: string | null
  avatar: string
  wpm: number
  accuracy: number
  score: number
}

function buildWhere({ mode, level, periodStart, userIds }: RankedFilter): Prisma.Sql {
  const conditions = [Prisma.sql`"gameMode" = ${mode}`, Prisma.sql`"level" = ${level}`]
  if (periodStart) {
    conditions.push(
      Prisma.sql`"createdAt" >= CAST(${periodStart.toISOString()}::text AS timestamp)`,
    )
  }
  if (userIds) {
    conditions.push(Prisma.sql`"userId" IN (${Prisma.join(userIds)})`)
  }
  return Prisma.join(conditions, ' AND ')
}

export async function findBestSessions({
  limit,
  offset,
  ...filter
}: RankedFilter & { limit: number; offset: number }): Promise<BestSession[]> {
  if (filter.userIds?.length === 0) return []

  return prisma.$queryRaw<BestSession[]>`
    WITH best AS (
      SELECT DISTINCT ON ("userId") "userId", "wpm", "accuracy", "score", "createdAt"
      FROM "GameSession"
      WHERE ${buildWhere(filter)}
      ORDER BY "userId", "score" DESC, "createdAt" ASC, "id" ASC
    ),
    page AS (
      SELECT * FROM best
      ORDER BY "score" DESC, "createdAt" ASC, "userId" ASC
      LIMIT ${limit} OFFSET ${offset}
    )
    SELECT page."userId", u."name", u."avatar", page."wpm", page."accuracy", page."score"
    FROM page
    JOIN "User" u ON u."id" = page."userId"
    ORDER BY page."score" DESC, page."createdAt" ASC, page."userId" ASC
  `
}

export async function countRankedUsers(
  filter: Pick<RankedFilter, 'mode' | 'level' | 'periodStart'>,
): Promise<number> {
  const [row] = await prisma.$queryRaw<{ total: number }[]>`
    SELECT COUNT(DISTINCT "userId")::int AS total
    FROM "GameSession"
    WHERE ${buildWhere(filter)}
  `
  return row.total
}
