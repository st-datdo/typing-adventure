import { prisma } from '@typing-adventure/db'
import type { Prisma } from '@typing-adventure/db'
import { SESSION_MODES, getDailyKey, isPracticeSession } from '@typing-adventure/game-engine'
import type { HistoryEntry, Level, UserRecord } from '@typing-adventure/game-engine'

const LEVELS: Level[] = ['easy', 'medium', 'hard']
const PRACTICE_MODES = SESSION_MODES.filter(isPracticeSession)
const EMPTY_BEST = { easy: 0, medium: 0, hard: 0 }

const SESSION_SELECT = {
  createdAt: true,
  level: true,
  wpm: true,
  cps: true,
  accuracy: true,
  timeSeconds: true,
  wordCount: true,
  score: true,
  stars: true,
  maxCombo: true,
} satisfies Prisma.GameSessionSelect

type SessionEvidence = Prisma.GameSessionGetPayload<{ select: typeof SESSION_SELECT }>

const findTopSession = (
  where: Prisma.GameSessionWhereInput,
  orderBy: Prisma.GameSessionOrderByWithRelationInput,
): Promise<SessionEvidence | null> =>
  prisma.gameSession.findFirst({
    where: { ...where, gameMode: { notIn: PRACTICE_MODES } },
    orderBy,
    select: SESSION_SELECT,
  })

export const SESSION_EVIDENCE_QUERIES: Record<
  string,
  (userId: string) => Promise<SessionEvidence | null>[]
> = {
  perfect: (userId) => [findTopSession({ userId }, { accuracy: 'desc' })],
  combo_50: (userId) => [findTopSession({ userId }, { maxCombo: 'desc' })],
  cps_5: (userId) => [findTopSession({ userId }, { cps: 'desc' })],
  three_star_all: (userId) =>
    LEVELS.map((level) => findTopSession({ userId, level }, { stars: 'desc' })),
}

export interface AchievementEvidence {
  records: UserRecord
  history: HistoryEntry[]
}

export async function loadAchievementEvidence(
  userId: string,
  claimedGoalStreak: number,
  unlockedIds: string[],
): Promise<AchievementEvidence> {
  const [record, ...sessions] = await Promise.all([
    prisma.userRecord.findUnique({ where: { userId } }),
    ...Object.entries(SESSION_EVIDENCE_QUERIES)
      .filter(([id]) => !unlockedIds.includes(id))
      .flatMap(([, query]) => query(userId)),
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
