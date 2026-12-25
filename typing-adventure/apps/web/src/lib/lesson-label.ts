import type { Lang, LessonDef, LessonGroupId } from '@typing-adventure/game-engine'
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
  passage: 'lessonPassage',
  'telex-letters': 'lessonTelexLetters',
  'telex-tones': 'lessonTelexTones',
  'telex-words': 'lessonTelexWords',
}

const LESSON_GOAL_KEYS: Record<string, TranslationKey> = {
  home: 'lessonGoalHome',
  top: 'lessonGoalTop',
  bottom: 'lessonGoalBottom',
  'home-top': 'lessonGoalHomeTop',
  all: 'lessonGoalAll',
  'numbers-mid': 'lessonGoalNumbersMid',
  'numbers-edge': 'lessonGoalNumbersEdge',
  'symbols-basic': 'lessonGoalSymbolsBasic',
  'symbols-shift': 'lessonGoalSymbolsShift',
  'numbers-real': 'lessonGoalNumbersReal',
  'numpad-digits': 'lessonGoalNumpadDigits',
  'numpad-math': 'lessonGoalNumpadMath',
  passage: 'lessonGoalPassage',
  'telex-letters': 'lessonGoalTelexLetters',
  'telex-tones': 'lessonGoalTelexTones',
  'telex-words': 'lessonGoalTelexWords',
}

const LESSON_GUIDE_KEYS: Record<string, TranslationKey> = {
  'telex-letters': 'lessonGuideTelexLetters',
  'telex-tones': 'lessonGuideTelexTones',
  'telex-words': 'lessonGuideTelexWords',
}

const LESSON_GROUP_KEYS: Record<LessonGroupId, TranslationKey> = {
  grade3: 'lessonGroupGrade3',
  grade4: 'lessonGroupGrade4',
  extra: 'lessonGroupExtra',
}

export function lessonLabel(lesson: LessonDef, lang: Lang): string {
  const key = LESSON_NAME_KEYS[lesson.id]
  return key ? plainLabel(t(lang, key)) : lesson.name
}

export function lessonGoal(lesson: LessonDef, lang: Lang): string | undefined {
  const key = LESSON_GOAL_KEYS[lesson.id]
  return key && t(lang, key)
}

export function lessonGuide(lesson: LessonDef, lang: Lang): string | undefined {
  const key = LESSON_GUIDE_KEYS[lesson.id]
  return key && t(lang, key)
}

export function lessonGroupLabel(id: LessonGroupId, lang: Lang): string {
  return t(lang, LESSON_GROUP_KEYS[id])
}
