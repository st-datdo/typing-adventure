import { prisma } from '@typing-adventure/db'

export const RECENT_SESSIONS_PER_STUDENT = 10

export interface RecentSession {
  userId: string
  wpm: number
  accuracy: number
  createdAt: Date
}

export async function findRecentSessionsByUser(
  userIds: string[],
  perUser = RECENT_SESSIONS_PER_STUDENT,
): Promise<RecentSession[]> {
  if (userIds.length === 0) return []

  return prisma.$queryRaw<RecentSession[]>`
    SELECT s."userId", s."wpm", s."accuracy", s."createdAt"
    FROM unnest(${userIds}::text[]) AS u("userId")
    CROSS JOIN LATERAL (
      SELECT g."userId", g."wpm", g."accuracy", g."createdAt", g."id"
      FROM "GameSession" g
      WHERE g."userId" = u."userId"
      ORDER BY g."createdAt" DESC, g."id" DESC
      LIMIT ${perUser}
    ) s
    ORDER BY s."userId", s."createdAt" DESC, s."id" DESC
  `
}
