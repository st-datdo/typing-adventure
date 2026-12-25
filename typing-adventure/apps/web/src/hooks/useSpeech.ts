'use client'

import { useRef, useCallback, useEffect, useMemo } from 'react'
import { SpeechEngine, getVoiceStatus, type SpeechLang } from '@/lib/audio/speech-engine'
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
    const { readGuide, lang } = useSettingsStore.getState()
    const guideSpeaking = readGuide && getVoiceStatus(lang) === 'ready'
    if (!guideSpeaking) gate.sync()
  }, [soundEnabled, gate])

  const speakGuide = useCallback(
    (text: string, lang: SpeechLang) => {
      getEngine().speakGuide(text, lang)
    },
    [getEngine],
  )

  const { speakLetter, speakWord, cancel } = gate

  return { speakLetter, speakWord, speakGuide, cancel }
}
