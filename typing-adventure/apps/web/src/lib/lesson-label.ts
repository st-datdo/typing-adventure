import type { Lang, LessonDef } from '@typing-adventure/game-engine'
import { t } from '@typing-adventure/i18n'
import type { TranslationKey } from '@typing-adventure/i18n'
import { plainLabel } from './kr/plain-label'

const LESSON_NAME_KEYS: Record<string, TranslationKey> = {
  all: 'lessonAll',
  'numbers-mid': 'lessonNumbersMid',
  'numbers-edge': 'lessonNumbersEdge',
  'symbols-basic': 'lessonSymbolsBasic',
  'symbols-shift': 'lessonSymbolsShift',
  'numbers-real': 'lessonNumbersReal',
  'numpad-digits': 'lessonNumpadDigits',
  'numpad-math': 'lessonNumpadMath',
}

export function lessonLabel(lesson: LessonDef, lang: Lang): string {
  const key = LESSON_NAME_KEYS[lesson.id]
  return key ? plainLabel(t(lang, key)) : lesson.name
}
