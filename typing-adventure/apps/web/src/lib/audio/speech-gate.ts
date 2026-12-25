import type { SpeechEngine, SpeechLang } from './speech-engine'

type GatedEngine = Pick<SpeechEngine, 'speakLetter' | 'speakSequence' | 'cancel'>

export function createSpeechGate(getEngine: () => GatedEngine, isEnabled: () => boolean) {
  return {
    speakLetter(char: string): void {
      if (isEnabled()) getEngine().speakLetter(char)
    },
    speakWord(word: string, lang: SpeechLang = 'en'): void {
      if (isEnabled()) getEngine().speakSequence([{ text: word, lang }])
    },
    cancel(): void {
      getEngine().cancel()
    },
    sync(): void {
      if (!isEnabled()) getEngine().cancel()
    },
  }
}
