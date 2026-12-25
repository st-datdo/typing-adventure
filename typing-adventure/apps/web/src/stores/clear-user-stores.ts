import { invalidateAchievementSync } from '@/lib/achievement-sync'
import { invalidateChildSync } from '@/lib/child-sync-cache'
import { invalidateUserLoads } from '@/lib/user-load'
import { useAccuracyGoalStore } from './accuracy-goal-store'
import { useSettingsStore } from './settings-store'
import { useDailyGoalStore } from './daily-goal-store'
import { useRecordsStore } from './records-store'
import { useTypingTestStore } from './typing-test-store'

export function clearUserLocalStores(): void {
  invalidateUserLoads()
  invalidateAchievementSync()
  invalidateChildSync()
  useSettingsStore.getState().clearAll()
  useDailyGoalStore.getState().clearAll()
  useRecordsStore.getState().clearAll()
  useAccuracyGoalStore.getState().clearAll()
  useTypingTestStore.getState().clearAll()
}
