'use client'

import { create } from 'zustand'
import type {
  ErrorMode,
  GameState,
  GameMode,
  Level,
  GameResult,
} from '@typing-adventure/game-engine'
import {
  createInitialState,
  createStateFromCustomText,
  createWeakPracticeState,
  processKeypress,
  processBackspace,
  calculateResult,
  isComboMilestone,
} from '@typing-adventure/game-engine'

interface GameStore {
  gameState: GameState
  isPlaying: boolean
  result: GameResult | null
  showCelebration: boolean
  customWords: string[] | undefined
  errorMode: ErrorMode

  setErrorMode: (mode: ErrorMode) => void
  handleBackspace: () => void

  startGame: (
    mode: GameMode,
    level: Level,
    wordCount: number,
    lessonIndex?: number,
    timeAttackDuration?: number,
    customWords?: string[],
  ) => void
  changeLevel: (level: Level, wordCount: number, customWords?: string[]) => void
  startCustomGame: (text: string, level: Level) => void
  startWeakPractice: (weakKeys: string[], level: Level, wordCount: number) => void
  handleKeypress: (char: string) => {
    isCorrect: boolean
    completedWord: string | null
    isMilestone: boolean
  }
  finishGame: () => void
  resetGame: () => void
  dismissCelebration: () => void
  setStartTime: (time: number) => void
}

export const useGameStore = create<GameStore>()((set, get) => ({
  gameState: createInitialState('classic', 'easy', 10),
  isPlaying: false,
  result: null,
  showCelebration: false,
  customWords: undefined,
  errorMode: 'block',

  setErrorMode: (mode) => {
    const { gameState } = get()
    set({
      errorMode: mode,
      ...(gameState.startTime === null && { gameState: { ...gameState, errorMode: mode } }),
    })
  },

  handleBackspace: () => {
    const { gameState } = get()
    const next = processBackspace(gameState)
    if (next !== gameState) set({ gameState: next })
  },

  startGame: (
    mode,
    level,
    wordCount,
    lessonIndex = 0,
    timeAttackDuration = 60,
    customWords = undefined,
  ) => {
    set({
      gameState: {
        ...createInitialState(mode, level, wordCount, lessonIndex, timeAttackDuration, customWords),
        errorMode: get().errorMode,
      },
      isPlaying: false,
      result: null,
      showCelebration: false,
      customWords,
    })
  },

  changeLevel: (level, wordCount, customWords) => {
    const { gameState, startGame } = get()
    startGame(
      gameState.gameMode,
      level,
      wordCount,
      gameState.lessonIndex,
      gameState.timeAttackDuration,
      customWords,
    )
  },

  startCustomGame: (text, level) => {
    set({
      gameState: { ...createStateFromCustomText(text, level), errorMode: get().errorMode },
      isPlaying: false,
      result: null,
      showCelebration: false,
    })
  },

  startWeakPractice: (weakKeys, level, wordCount) => {
    set({
      gameState: {
        ...createWeakPracticeState(weakKeys, level, wordCount, Math.random),
        errorMode: get().errorMode,
      },
      isPlaying: false,
      result: null,
      showCelebration: false,
    })
  },

  handleKeypress: (char) => {
    const { gameState } = get()
    if (gameState.isFinished) return { isCorrect: false, completedWord: null, isMilestone: false }

    const { newState, isCorrect, completedWord } = processKeypress(gameState, char)
    const isMilestone = isCorrect && isComboMilestone(newState.combo)

    set({ gameState: newState, isPlaying: true })

    if (newState.isFinished) {
      const elapsed = newState.startTime ? (Date.now() - newState.startTime) / 1000 : 0
      const result = calculateResult(newState, elapsed)
      set({ result, showCelebration: true, isPlaying: false })
    }

    return { isCorrect, completedWord, isMilestone }
  },

  finishGame: () => {
    const { gameState } = get()
    if (gameState.isFinished) return
    const elapsed = gameState.startTime ? (Date.now() - gameState.startTime) / 1000 : 0
    const result = calculateResult(gameState, elapsed)
    set({
      gameState: { ...gameState, isFinished: true },
      result,
      showCelebration: true,
      isPlaying: false,
    })
  },

  resetGame: () => {
    const { gameState, customWords, errorMode } = get()
    set({
      gameState: {
        ...createInitialState(
          gameState.gameMode,
          gameState.level,
          gameState.wordBoundaries.length || 10,
          gameState.lessonIndex,
          gameState.timeAttackDuration,
          customWords,
        ),
        errorMode,
      },
      isPlaying: false,
      result: null,
      showCelebration: false,
    })
  },

  dismissCelebration: () => set({ showCelebration: false }),

  setStartTime: (time) => {
    const { gameState } = get()
    if (gameState.startTime === null) {
      set({ gameState: { ...gameState, startTime: time } })
    }
  },
}))
