import { invalidateAchievementSync, syncAchievementsOnLogin } from '@/lib/achievement-sync'
import { getProfile } from '@/lib/api/users'
import { syncRecordsOnLogin } from '@/lib/records-sync'
import { createUserLoad } from '@/lib/user-load'
import { useSettingsStore } from '@/stores/settings-store'

export const profileLoad = createUserLoad(async (_userId, isCurrent) => {
  const res = await getProfile()
  if (!res.success || !res.data || !isCurrent()) return false
  const { name, avatar, settings } = res.data
  useSettingsStore.getState().loadFromServer({ name, avatar, settings })
  return true
})

export const recordsLoad = createUserLoad((_userId, isCurrent) => syncRecordsOnLogin(isCurrent))

let achievementsUserId: string | null = null

export const achievementsLoad = createUserLoad((userId) => {
  if (achievementsUserId !== userId) invalidateAchievementSync()
  achievementsUserId = userId
  return syncAchievementsOnLogin()
})
