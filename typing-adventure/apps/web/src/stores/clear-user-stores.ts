import { invalidateAchievementSync } from '@/lib/achievement-sync'
import { useAccuracyGoalStore } from './accuracy-goal-store'
import { useSettingsStore } from './settings-store'
import { useDailyGoalStore } from './daily-goal-store'
import { useRecordsStore } from './records-store'

export function clearUserLocalStores(): void {
  invalidateAchievementSync()
  useSettingsStore.getState().clearAll()
  useDailyGoalStore.getState().clearAll()
  useRecordsStore.getState().clearAll()
  useAccuracyGoalStore.getState().clearAll()
}
