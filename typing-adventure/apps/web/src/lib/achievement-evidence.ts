import { prisma } from '@typing-adventure/db'
import { getDailyKey } from '@typing-adventure/game-engine'
import type { HistoryEntry, Level, UserRecord } from '@typing-adventure/game-engine'

const LEVELS: Level[] = ['easy', 'medium', 'hard']
const EMPTY_BEST = { easy: 0, medium: 0, hard: 0 }

export interface AchievementEvidence {
  records: UserRecord
  history: HistoryEntry[]
}

export async function loadAchievementEvidence(
  userId: string,
  claimedGoalStreak: number,
): Promise<AchievementEvidence> {
  const [record, ...sessions] = await Promise.all([
    prisma.userRecord.findUnique({ where: { userId } }),
    prisma.gameSession.findFirst({ where: { userId }, orderBy: { accuracy: 'desc' } }),
    prisma.gameSession.findFirst({ where: { userId }, orderBy: { maxCombo: 'desc' } }),
    prisma.gameSession.findFirst({ where: { userId }, orderBy: { cps: 'desc' } }),
    ...LEVELS.map((level) =>
      prisma.gameSession.findFirst({ where: { userId, level }, orderBy: { stars: 'desc' } }),
    ),
  ])

  const maxDayStreak = record?.maxDayStreak ?? 0

  return {
    records: {
      bestWpm: { ...EMPTY_BEST, ...(record?.bestWpm as Record<string, number> | undefined) },
      bestAccuracy: {
        ...EMPTY_BEST,
        ...(record?.bestAccuracy as Record<string, number> | undefined),
      },
      bestScore: { ...EMPTY_BEST, ...(record?.bestScore as Record<string, number> | undefined) },
      totalGames: record?.totalGames ?? 0,
      totalWords: record?.totalWords ?? 0,
      dayStreak: maxDayStreak,
      goalStreak: Math.min(claimedGoalStreak, maxDayStreak),
      lastPlayDate: record?.lastPlayDate ? getDailyKey(record.lastPlayDate) : null,
    },
    history: sessions
      .filter((s) => s !== null)
      .map((s) => ({
        date: s.createdAt.toISOString(),
        level: s.level as Level,
        wpm: s.wpm,
        cps: s.cps,
        accuracy: s.accuracy,
        time: s.timeSeconds,
        wordCount: s.wordCount,
        score: s.score,
        stars: s.stars,
        maxCombo: s.maxCombo,
      })),
  }
}
