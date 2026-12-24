import { checkAchievementsApi, getAchievements } from '@/lib/api/achievements'
import { useDailyGoalStore } from '@/stores/daily-goal-store'
import { useRecordsStore } from '@/stores/records-store'

let epoch = 0
let loginSync: Promise<void> = Promise.resolve()

export function invalidateAchievementSync(): void {
  epoch += 1
  loginSync = Promise.resolve()
}

const checkOnServer = () => checkAchievementsApi(useDailyGoalStore.getState().progress.goalStreak)

async function replaceFromServer(): Promise<void> {
  const startedAt = epoch
  const checked = await checkOnServer()
  if (!checked.success || startedAt !== epoch) return
  const list = await getAchievements()
  if (!list.success || !list.data || startedAt !== epoch) return
  useRecordsStore
    .getState()
    .setAchievements(list.data.filter((ach) => ach.unlocked).map((ach) => ach.id))
}

export function syncAchievementsOnLogin(): Promise<void> {
  loginSync = replaceFromServer()
  return loginSync
}

export async function syncAchievementsAfterGame(): Promise<void> {
  const startedAt = epoch
  await loginSync
  if (startedAt !== epoch) return
  const checked = await checkOnServer()
  if (!checked.success || !checked.data || startedAt !== epoch) return
  useRecordsStore.getState().unlockAchievements(checked.data.newUnlocks)
}
