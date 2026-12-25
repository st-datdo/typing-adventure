import { useSettingsStore } from '@/stores/settings-store'
import { SoundEngine } from './sound-engine'
import { SpeechEngine } from './speech-engine'

let sharedSound: SoundEngine | null = null
let sharedSpeech: SpeechEngine | null = null

export function getSharedSound(): SoundEngine {
  sharedSound ??= new SoundEngine()
  sharedSound.enabled = useSettingsStore.getState().soundEnabled
  return sharedSound
}

export function getSharedSpeech(): SpeechEngine {
  sharedSpeech ??= new SpeechEngine()
  return sharedSpeech
}
