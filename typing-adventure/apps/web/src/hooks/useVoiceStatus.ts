'use client'

import { useSyncExternalStore } from 'react'
import {
  getVoiceStatus,
  subscribeVoices,
  type SpeechLang,
  type VoiceStatus,
} from '@/lib/audio/speech-engine'

export function useVoiceStatus(lang: SpeechLang): VoiceStatus {
  return useSyncExternalStore(
    subscribeVoices,
    () => getVoiceStatus(lang),
    () => 'ready',
  )
}
