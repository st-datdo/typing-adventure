'use client'

import { getTelexPrompt, needsBackspace } from '@typing-adventure/game-engine'
import type { GameState } from '@typing-adventure/game-engine'
import { t } from '@typing-adventure/i18n'
import { useSettingsStore } from '@/stores/settings-store'

interface TelexPromptProps {
  gameState: GameState
}

export function TelexPrompt({ gameState }: TelexPromptProps) {
  const keyboardCase = useSettingsStore((s) => s.keyboardCase)
  const lang = useSettingsStore((s) => s.lang)
  const prompt = getTelexPrompt(gameState)
  if (!prompt) return null

  const { word, keys, typed } = prompt
  const wordEnd = gameState.currentIndex - typed + keys.length
  const shownKeys = gameState.text[wordEnd] === ' ' ? [...keys, ' '] : [...keys]
  const blocked = needsBackspace(gameState)
  const cased = (s: string) => (keyboardCase === 'upper' ? s.toUpperCase() : s)

  const keyClass = (i: number) => {
    if (i < typed) return 'telex-key telex-key--done'
    if (i === typed && !blocked) return 'telex-key telex-key--active'
    return 'telex-key'
  }

  return (
    <div className="telex-prompt" role="group" aria-label={t(lang, 'telexPromptLabel')}>
      <span className="telex-word" lang="vi">
        {cased(word)}
      </span>
      <span className="telex-keys">
        {shownKeys.map((key, i) => (
          <kbd key={i} className={keyClass(i)} data-key={key}>
            {key === ' ' ? '␣' : cased(key)}
          </kbd>
        ))}
      </span>
    </div>
  )
}
