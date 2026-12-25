'use client'

import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import {
  createTypingTest,
  getTypingTestTier,
  processKeypress,
  recordTypingTestBest,
  scoreTypingTest,
} from '@typing-adventure/game-engine'
import type {
  GameState,
  Level,
  TestTier,
  TypingTestBests,
  TypingTestScore,
} from '@typing-adventure/game-engine'

export interface TypingTestResult extends TypingTestScore {
  level: Level
  tier: TestTier | null
  date: string
}

interface TypingTestState {
  gameState: GameState
  result: TypingTestResult | null
  bests: TypingTestBests
}

interface TypingTestActions {
  start: (level: Level) => void
  setStartTime: (time: number) => void
  keypress: (char: string) => boolean
  finish: (now: number) => void
  clearAll: () => void
}

export type TypingTestStore = TypingTestState & TypingTestActions

export const useTypingTestStore = create<TypingTestStore>()(
  persist(
    (set, get) => ({
      gameState: createTypingTest('easy'),
      result: null,
      bests: {},

      start: (level) => {
        set({ gameState: createTypingTest(level), result: null })
      },

      setStartTime: (time) => {
        const { gameState } = get()
        if (gameState.startTime === null) {
          set({ gameState: { ...gameState, startTime: time } })
        }
      },

      keypress: (char) => {
        const { gameState, result } = get()
        if (result || gameState.isFinished) return false
        const { newState, isCorrect } = processKeypress(gameState, char)
        set({ gameState: newState })
        return isCorrect
      },

      finish: (now) => {
        const { gameState, result, bests } = get()
        if (result) return
        const elapsed = gameState.startTime === null ? 0 : (now - gameState.startTime) / 1000
        const score = scoreTypingTest(gameState, elapsed)
        const level = gameState.level
        const tier = getTypingTestTier(level, score.netWpm, score.accuracy)
        const date = new Date(now).toISOString().slice(0, 10)
        set({
          gameState: { ...gameState, isFinished: true, timeRemaining: 0 },
          result: { ...score, level, tier, date },
          bests: recordTypingTestBest(bests, level, {
            tier,
            netWpm: score.netWpm,
            accuracy: score.accuracy,
            date,
          }),
        })
      },

      clearAll: () => set({ gameState: createTypingTest('easy'), result: null, bests: {} }),
    }),
    {
      name: 'typingAdventure_typingTest',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ bests: state.bests }),
    },
  ),
)
