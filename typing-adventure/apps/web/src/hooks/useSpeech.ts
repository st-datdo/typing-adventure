'use client'

import { useEffect, useMemo } from 'react'
import { getSharedSpeech } from '@/lib/audio/shared-engines'
import { createSpeechGate } from '@/lib/audio/speech-gate'
import { useSettingsStore } from '@/stores/settings-store'

export function useSpeech() {
  const speechRate = useSettingsStore((s) => s.speechRate)
  const soundEnabled = useSettingsStore((s) => s.soundEnabled)

  useEffect(() => {
    getSharedSpeech().setRate(speechRate)
  }, [speechRate])

  const gate = useMemo(
    () => createSpeechGate(getSharedSpeech, () => useSettingsStore.getState().soundEnabled),
    [],
  )

  useEffect(() => {
    gate.sync()
  }, [soundEnabled, gate])

  const { speakLetter, speakWord, speakGuide, cancel } = gate

  return { speakLetter, speakWord, speakGuide, cancel }
}
