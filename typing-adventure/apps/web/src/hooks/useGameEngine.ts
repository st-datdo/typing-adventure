'use client'

import { useCallback, useEffect, useRef } from 'react'
import { useGameStore } from '@/stores/game-store'
import { useSettingsStore } from '@/stores/settings-store'
import { useRecordsStore } from '@/stores/records-store'
import { useComboCelebrationStore } from '@/stores/combo-celebration-store'
import { useFxStore } from '@/stores/fx-store'
import { useDailyGoalStore } from '@/stores/daily-goal-store'
import { localToday } from '@/lib/little/today'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { effectiveLevel } from '@/lib/fx/levels'
import { soundCue } from '@/lib/fx/tiers'
import { useSound } from '@/hooks/useSound'
import { useSpeech } from '@/hooks/useSpeech'
import { startTimeAttackTimer } from '@/lib/time-attack-timer'
import { checkAchievements } from '@typing-adventure/game-engine'

export function useGameEngine() {
  const gameStore = useGameStore()
  const settings = useSettingsStore()
  const recordsStore = useRecordsStore()
  const { play, playStep, playWrong, playComplete, playClick } = useSound()
  const reducedMotion = usePrefersReducedMotion()
  const { speakLetter, speakWord, cancel: cancelSpeech } = useSpeech()
  const hiddenInputRef = useRef<HTMLInputElement | null>(null)

  const { gameState, result, showCelebration } = gameStore

  // Timer
  useEffect(() => {
    return startTimeAttackTimer(gameState, () => useGameStore.getState().finishGame())
  }, [gameState.startTime, gameState.isFinished, gameState.gameMode, gameState.timeAttackDuration])

  useEffect(() => {
    if (gameState.startTime === null) {
      useComboCelebrationStore.getState().clear()
      useFxStore.getState().reset()
    }
  }, [gameState.startTime])

  useEffect(() => {
    useFxStore
      .getState()
      .dispatch({ type: 'level', value: effectiveLevel(settings.effectsLevel, reducedMotion) })
  }, [settings.effectsLevel, reducedMotion])

  useEffect(() => {
    useGameStore.getState().setErrorMode(settings.errorMode)
  }, [settings.errorMode])

  // Save result when game finishes
  useEffect(() => {
    if (result && showCelebration) {
      playComplete()

      recordsStore.addHistory({
        date: new Date().toISOString(),
        level: gameState.level,
        wpm: result.wpm,
        cps: result.cps,
        accuracy: result.accuracy,
        time: result.timeSeconds,
        wordCount: result.wordCount,
        score: result.score,
        stars: result.stars,
        maxCombo: result.maxCombo,
      })

      recordsStore.updateRecords(
        gameState.level,
        result.wpm,
        result.accuracy,
        result.wordCount,
        result.score,
      )

      // Check achievements
      const newUnlocks = checkAchievements(
        { ...recordsStore.records, goalStreak: useDailyGoalStore.getState().progress.goalStreak },
        recordsStore.history,
        recordsStore.unlockedAchievements,
      )
      if (newUnlocks.length > 0) {
        recordsStore.unlockAchievements(newUnlocks)
      }
    }
  }, [result, showCelebration])

  const handleKeypress = useCallback(
    (char: string) => {
      if (gameState.isFinished) return

      // Start timer on first keypress
      if (!gameState.startTime) {
        gameStore.setStartTime(Date.now())
      }

      const goalReached = useDailyGoalStore
        .getState()
        .recordKeystroke(Date.now(), localToday(), settings.dailyGoalMinutes)
      if (goalReached) play('fanfare')

      const before = useGameStore.getState().gameState
      const { isCorrect, completedWord, isMilestone } = gameStore.handleKeypress(char)

      const celebration = useComboCelebrationStore.getState()
      const fx = useFxStore.getState()
      const after = useGameStore.getState().gameState
      if (after.isFinished) {
        celebration.finish()
        fx.reset()
      } else {
        if (isMilestone) celebration.celebrate(after.combo)
        let word: [number, number] | null = null
        if (completedWord && char !== ' ') {
          let start = before.currentIndex
          while (start > 0 && before.text[start - 1] !== ' ') start--
          word = [start, before.currentIndex + 1]
        }
        fx.dispatch({
          type: 'key',
          correct: isCorrect,
          combo: after.combo,
          index: before.currentIndex,
          char,
          word,
          now: Date.now(),
        })
      }

      if (isCorrect) {
        const cue = soundCue(after.combo)
        if (cue.kind === 'tier') play(cue.sound)
        else playStep(cue.step)
        if (settings.soundMode === 'character' && char !== ' ') {
          speakLetter(char)
        } else if (settings.soundMode === 'word' && completedWord && char !== ' ') {
          speakWord(completedWord)
        }
      } else {
        playWrong()
      }
    },
    [gameState.isFinished, gameState.startTime, settings.soundMode, settings.dailyGoalMinutes],
  )

  const handleBackspace = useCallback(() => {
    const before = useGameStore.getState().gameState
    useGameStore.getState().handleBackspace()
    if (useGameStore.getState().gameState !== before) playClick()
  }, [playClick])

  const resetGame = useCallback(() => {
    cancelSpeech()
    const { customWords } = useGameStore.getState()
    gameStore.startGame(
      gameState.gameMode,
      settings.level,
      settings.wordCount,
      gameState.lessonIndex,
      gameState.timeAttackDuration,
      customWords,
    )
  }, [
    gameState.gameMode,
    settings.level,
    settings.wordCount,
    gameState.lessonIndex,
    gameState.timeAttackDuration,
  ])

  const focusInput = useCallback(() => {
    hiddenInputRef.current?.focus()
  }, [])

  return {
    gameState,
    result,
    showCelebration,
    handleKeypress,
    handleBackspace,
    resetGame,
    focusInput,
    hiddenInputRef,
  }
}
