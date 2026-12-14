'use client'

import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { DailyGoalProgress } from '@typing-adventure/game-engine'
import { addTypingTime, emptyDailyGoal, settleDailyGoal } from '@typing-adventure/game-engine'

interface DailyGoalState {
  progress: DailyGoalProgress
  celebratedAt: number | null
}

interface DailyGoalActions {
  recordKeystroke: (now: number, today: string, goalMinutes: number) => boolean
  dismissCelebration: () => void
  clearAll: () => void
}

export type DailyGoalStore = DailyGoalState & DailyGoalActions

export const useDailyGoalStore = create<DailyGoalStore>()(
  persist(
    (set, get) => ({
      progress: emptyDailyGoal(),
      celebratedAt: null,

      recordKeystroke: (now, today, goalMinutes) => {
        const typed = addTypingTime(get().progress, now, today)
        const { progress, justReached } = settleDailyGoal(typed, goalMinutes, today)
        set(justReached ? { progress, celebratedAt: now } : { progress })
        return justReached
      },

      dismissCelebration: () => set({ celebratedAt: null }),

      clearAll: () => set({ progress: emptyDailyGoal(), celebratedAt: null }),
    }),
    {
      name: 'typingAdventure_dailyGoal',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ progress: state.progress }),
    },
  ),
)
