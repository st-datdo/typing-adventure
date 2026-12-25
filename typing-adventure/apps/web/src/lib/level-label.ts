import { t, type TranslationKey } from '@typing-adventure/i18n'
import type { Lang } from '@typing-adventure/game-engine'

const LEVEL_KEYS = new Map<string, TranslationKey>([
  ['easy', 'lvEasy'],
  ['medium', 'lvMedium'],
  ['hard', 'lvHard'],
])

export function levelLabel(lang: Lang, level: string): string {
  const key = LEVEL_KEYS.get(level)
  return key ? t(lang, key) : level
}
