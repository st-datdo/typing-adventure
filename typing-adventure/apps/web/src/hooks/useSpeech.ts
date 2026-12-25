'use client'

import { useRef, useCallback, useEffect, useMemo } from 'react'
import { SpeechEngine } from '@/lib/audio/speech-engine'
import { createSpeechGate } from '@/lib/audio/speech-gate'
import { useSettingsStore } from '@/stores/settings-store'

export function useSpeech() {
  const engineRef = useRef<SpeechEngine | null>(null)
  const speechRate = useSettingsStore((s) => s.speechRate)
  const soundEnabled = useSettingsStore((s) => s.soundEnabled)

  const getEngine = useCallback(() => {
    if (!engineRef.current) {
      engineRef.current = new SpeechEngine()
    }
    return engineRef.current
  }, [])

  useEffect(() => {
    getEngine().setRate(speechRate)
  }, [speechRate, getEngine])

  const gate = useMemo(
    () => createSpeechGate(getEngine, () => useSettingsStore.getState().soundEnabled),
    [getEngine],
  )

  useEffect(() => {
    gate.sync()
  }, [soundEnabled, gate])

  const { speakLetter, speakWord, speakGuide, cancel } = gate

  return { speakLetter, speakWord, speakGuide, cancel }
}
