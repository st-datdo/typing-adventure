'use client'

import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { DailyGoalProgress } from '@typing-adventure/game-engine'
import {
  activeMsToday,
  addTypingTime,
  emptyDailyGoal,
  settleDailyGoal,
} from '@typing-adventure/game-engine'
import { createThrottledPersistStorage } from '@/lib/throttled-persist-storage'

const WRITE_DELAY_MS = 2000
const RING_STEP_MS = 1000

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

const baseStorage = createJSONStorage<Pick<DailyGoalState, 'progress'>>(() => localStorage)
const storage = baseStorage && createThrottledPersistStorage(baseStorage, WRITE_DELAY_MS)

export const useDailyGoalStore = create<DailyGoalStore>()(
  persist(
    (set, get) => ({
      progress: emptyDailyGoal(),
      celebratedAt: null,

      recordKeystroke: (now, today, goalMinutes) => {
        const typed = addTypingTime(get().progress, now, today)
        const { progress, justReached } = settleDailyGoal(typed, goalMinutes, today)
        set(justReached ? { progress, celebratedAt: now } : { progress })
        if (justReached) storage?.flush()
        return justReached
      },

      dismissCelebration: () => set({ celebratedAt: null }),

      clearAll: () => {
        set({ progress: emptyDailyGoal(), celebratedAt: null })
        storage?.flush()
      },
    }),
    {
      name: 'typingAdventure_dailyGoal',
      storage,
      partialize: (state) => ({ progress: state.progress }),
    },
  ),
)

export function selectRingActiveMs(state: Pick<DailyGoalState, 'progress'>, today: string): number {
  return Math.floor(activeMsToday(state.progress, today) / RING_STEP_MS) * RING_STEP_MS
}

if (storage && typeof window !== 'undefined' && typeof document !== 'undefined') {
  window.addEventListener('pagehide', storage.flush)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') storage.flush()
  })
}
