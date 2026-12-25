'use client'

import { create } from 'zustand'
import {
  MIN_ACCURACY_DEFAULT,
  meetsAccuracyGoal,
  nextMissStreak,
} from '@typing-adventure/game-engine'
import type { GameResult } from '@typing-adventure/game-engine'

interface AccuracyGoalStore {
  minAccuracy: number
  missStreaks: Record<number, number>
  lastResult: GameResult | null
  setMinAccuracy: (minAccuracy: number) => void
  recordResult: (lessonIndex: number, result: GameResult) => void
  clearAll: () => void
}

const INITIAL = { minAccuracy: MIN_ACCURACY_DEFAULT, missStreaks: {}, lastResult: null }

export const useAccuracyGoalStore = create<AccuracyGoalStore>()((set, get) => ({
  ...INITIAL,

  setMinAccuracy: (minAccuracy) => set({ minAccuracy }),

  recordResult: (lessonIndex, result) => {
    const { minAccuracy, missStreaks, lastResult } = get()
    if (result === lastResult) return
    const passed = meetsAccuracyGoal(result.accuracy, minAccuracy)
    set({
      lastResult: result,
      missStreaks: {
        ...missStreaks,
        [lessonIndex]: nextMissStreak(missStreaks[lessonIndex] ?? 0, passed),
      },
    })
  },

  clearAll: () => set(INITIAL),
}))
