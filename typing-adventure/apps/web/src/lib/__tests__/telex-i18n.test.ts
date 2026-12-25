import { describe, expect, it } from 'vitest'
import { LESSONS } from '@typing-adventure/game-engine'
import { vi as viDict, en as enDict } from '@typing-adventure/i18n'
import { lessonGoal, lessonGuide, lessonLabel } from '../lesson-label'
import { plainLabel } from '../kr/plain-label'

const dicts: Record<'vi' | 'en', Record<string, string>> = { vi: viDict, en: enDict }

const LESSON_KEYS: [string, string][] = [
  ['telex-letters', 'TelexLetters'],
  ['telex-tones', 'TelexTones'],
  ['telex-words', 'TelexWords'],
]

const NOTICE_KEYS = [
  'telexTurnOffIme',
  'telexPromptLabel',
  'imeNoticeTitle',
  'imeNoticeBody',
  'imeNoticeStepWindows',
  'imeNoticeStepMac',
  'imeNoticeDone',
]

describe('Telex i18n', () => {
  const keys = [
    ...LESSON_KEYS.flatMap(([, k]) => [`lesson${k}`, `lessonGoal${k}`, `lessonGuide${k}`]),
    ...NOTICE_KEYS,
  ]

  it.each(keys)('TLX-06 %s is filled in and differs between vi and en', (key) => {
    expect(dicts.vi[key]?.trim()).toBeTruthy()
    expect(dicts.en[key]?.trim()).toBeTruthy()
    expect(dicts.vi[key]).not.toBe(dicts.en[key])
  })

  it.each(['vi', 'en'] as const)('TLX-06 lessons use their own keys (%s)', (lang) => {
    for (const [id, key] of LESSON_KEYS) {
      const lesson = LESSONS.find((l) => l.id === id)!
      expect(lessonLabel(lesson, lang)).toBe(plainLabel(dicts[lang][`lesson${key}`]))
      expect(lessonGoal(lesson, lang)).toBe(dicts[lang][`lessonGoal${key}`])
      expect(lessonGuide(lesson, lang)).toBe(dicts[lang][`lessonGuide${key}`])
    }
  })

  it('TLX-06 other lessons have no Telex guide', () => {
    for (const lesson of LESSONS.filter((l) => !l.telexWords)) {
      expect(lessonGuide(lesson, 'vi'), lesson.id).toBeUndefined()
    }
  })
})
