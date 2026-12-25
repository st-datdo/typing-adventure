import { checkAchievements } from '@typing-adventure/game-engine'
import type { GameResult, Level } from '@typing-adventure/game-engine'
import { useDailyGoalStore } from '@/stores/daily-goal-store'
import { useRecordsStore } from '@/stores/records-store'

export function recordFinishedGame(level: Level, result: GameResult, isPractice = false): string[] {
  const { addHistory, updateRecords, unlockAchievements } = useRecordsStore.getState()

  addHistory({
    date: new Date().toISOString(),
    level,
    wpm: result.wpm,
    cps: result.cps,
    accuracy: result.accuracy,
    time: result.timeSeconds,
    wordCount: result.wordCount,
    score: result.score,
    stars: result.stars,
    maxCombo: result.maxCombo,
    ...(isPractice && { practice: true }),
  })
  updateRecords(level, result.wpm, result.accuracy, result.wordCount, result.score, isPractice)

  const { records, history, unlockedAchievements } = useRecordsStore.getState()
  const { goalStreak } = useDailyGoalStore.getState().progress
  const newUnlocks = checkAchievements({ ...records, goalStreak }, history, unlockedAchievements)
  if (newUnlocks.length > 0) unlockAchievements(newUnlocks)
  return newUnlocks
}
