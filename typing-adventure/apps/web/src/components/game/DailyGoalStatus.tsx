'use client'

import type { Lang } from '@typing-adventure/game-engine'
import { currentGoalStreak } from '@typing-adventure/game-engine'
import { localToday } from '@/lib/little/today'
import { selectRingActiveMs, useDailyGoalStore } from '@/stores/daily-goal-store'
import { DailyGoalRing } from './DailyGoalRing'

interface DailyGoalStatusProps {
  goalMinutes: number
  lang: Lang
}

export function DailyGoalStatus({ goalMinutes, lang }: DailyGoalStatusProps) {
  const today = localToday()
  const activeMs = useDailyGoalStore((s) => selectRingActiveMs(s, today))
  const streak = useDailyGoalStore((s) => currentGoalStreak(s.progress, today))
  const celebrate = useDailyGoalStore((s) => s.celebratedAt !== null)

  return (
    <DailyGoalRing
      activeMs={activeMs}
      goalMinutes={goalMinutes}
      streak={streak}
      lang={lang}
      celebrate={celebrate}
    />
  )
}
