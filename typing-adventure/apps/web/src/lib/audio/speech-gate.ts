import { getVoiceStatus, type SpeechEngine, type SpeechLang } from './speech-engine'

type GatedEngine = Pick<SpeechEngine, 'speakLetter' | 'speakSequence' | 'speakGuide' | 'cancel'>

let guideHasVoice = false

export function createSpeechGate(getEngine: () => GatedEngine, isEnabled: () => boolean) {
  const cancel = (): void => {
    guideHasVoice = false
    getEngine().cancel()
  }

  return {
    speakLetter(char: string): void {
      if (!isEnabled()) return
      guideHasVoice = false
      getEngine().speakLetter(char)
    },
    speakWord(word: string, lang: SpeechLang = 'en'): void {
      if (!isEnabled()) return
      guideHasVoice = false
      getEngine().speakSequence([{ text: word, lang }])
    },
    speakGuide(text: string, lang: SpeechLang): void {
      if (getVoiceStatus(lang) !== 'ready') return
      guideHasVoice = true
      getEngine().speakGuide(text, lang)
    },
    cancel,
    sync(): void {
      if (!isEnabled() && !guideHasVoice) cancel()
    },
  }
}
