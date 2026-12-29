'use client'

import { useCallback, useEffect, useRef } from 'react'
import { getTelexPrompt } from '@typing-adventure/game-engine'
import { useGameStore } from '@/stores/game-store'
import { useSettingsStore } from '@/stores/settings-store'
import { useComboCelebrationStore } from '@/stores/combo-celebration-store'
import { useFxStore } from '@/stores/fx-store'
import { useDailyGoalStore } from '@/stores/daily-goal-store'
import { useAccuracyGoalStore } from '@/stores/accuracy-goal-store'
import { localToday } from '@/lib/little/today'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { effectiveLevel } from '@/lib/fx/levels'
import { soundCue } from '@/lib/fx/tiers'
import { useSound } from '@/hooks/useSound'
import { useSpeech } from '@/hooks/useSpeech'
import { useReadGuideReady } from '@/hooks/useReadGuide'
import { startTimeAttackTimer } from '@/lib/time-attack-timer'
import { recordFinishedGame } from '@/lib/record-finished-game'
import { claimFinishedGame } from '@/lib/finished-game-claims'

export function useGameEngine(onKeyResult?: (char: string, isCorrect: boolean) => void) {
  const gameStore = useGameStore()
  const settings = useSettingsStore()
  const { play, playStep, playWrong, playComplete, playClick } = useSound()
  const reducedMotion = usePrefersReducedMotion()
  const { speakLetter, speakWord, cancel: cancelSpeech } = useSpeech()
  const readGuideReady = useReadGuideReady()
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
    if (result && showCelebration && claimFinishedGame('record', result)) {
      playComplete()
      recordFinishedGame(gameState.level, result, gameState.practice !== undefined)
      if (gameState.gameMode === 'lesson') {
        useAccuracyGoalStore.getState().recordResult(gameState.lessonIndex, result)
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
      onKeyResult?.(char, isCorrect)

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
        if (!readGuideReady && char !== ' ') {
          if (settings.soundMode === 'character') {
            speakLetter(char)
          } else if (settings.soundMode === 'word' && completedWord) {
            const telexWord = getTelexPrompt(before)?.word
            if (telexWord) speakWord(telexWord, 'vi')
            else speakWord(completedWord)
          }
        }
      } else {
        playWrong()
      }
    },
    [
      gameState.isFinished,
      gameState.startTime,
      settings.soundMode,
      settings.dailyGoalMinutes,
      readGuideReady,
      play,
      playStep,
      playWrong,
      speakLetter,
      speakWord,
      onKeyResult,
    ],
  )

  const handleBackspace = useCallback(() => {
    const before = useGameStore.getState().gameState
    useGameStore.getState().handleBackspace()
    if (useGameStore.getState().gameState !== before) playClick()
  }, [playClick])

  const playAgain = useCallback(() => {
    cancelSpeech()
    const { level, wordCount } = useSettingsStore.getState()
    useGameStore.getState().resetGame(level, wordCount)
  }, [cancelSpeech])

  return {
    gameState,
    result,
    showCelebration,
    handleKeypress,
    handleBackspace,
    playAgain,
    hiddenInputRef,
  }
}
