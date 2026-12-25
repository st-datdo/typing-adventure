import { apiClient } from './client'

interface AchievementStatus {
  id: string
  icon: string
  nameKey: string
  descKey: string
  unlocked: boolean
  unlockedAt: string | null
}

export function getAchievements() {
  return apiClient<AchievementStatus[]>('/api/achievements')
}

export function checkAchievementsApi(goalStreak: number) {
  return apiClient<{ newUnlocks: string[] }>('/api/achievements/check', {
    method: 'POST',
    body: JSON.stringify({ goalStreak }),
  })
}
