'use client'

import { useEffect } from 'react'
import { getLessonKeypad, needsBackspace } from '@typing-adventure/game-engine'
import type { GameState } from '@typing-adventure/game-engine'
import { useSpeech } from '@/hooks/useSpeech'
import { useVoiceStatus } from '@/hooks/useVoiceStatus'
import { readGuideText } from '@/lib/read-guide'
import { useSettingsStore } from '@/stores/settings-store'

export function useReadGuideReady(): boolean {
  const readGuide = useSettingsStore((s) => s.readGuide)
  const lang = useSettingsStore((s) => s.lang)
  const voiceStatus = useVoiceStatus(lang)
  return readGuide && voiceStatus === 'ready'
}

interface ReadGuideOptions {
  gameState: GameState
  paused: boolean
}

export function useReadGuide({ gameState, paused }: ReadGuideOptions) {
  const ready = useReadGuideReady()
  const lang = useSettingsStore((s) => s.lang)
  const { speakGuide, cancel } = useSpeech()
  const { currentIndex, wordBoundaries } = gameState

  const text =
    ready && !paused && !gameState.isFinished
      ? readGuideText({
          expected: gameState.text[currentIndex] ?? null,
          needsBackspace: needsBackspace(gameState),
          keypad: getLessonKeypad(gameState.gameMode, gameState.lessonIndex),
          lang,
        })
      : null

  useEffect(() => {
    if (text === null) return
    speakGuide(text, lang)
    return cancel
  }, [text, currentIndex, wordBoundaries, lang, speakGuide, cancel])
}
