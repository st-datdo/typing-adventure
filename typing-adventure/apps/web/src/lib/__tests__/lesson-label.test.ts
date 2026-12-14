import { describe, expect, it } from 'vitest'
import { LESSONS } from '@typing-adventure/game-engine'
import { vi as viDict, en as enDict } from '@typing-adventure/i18n'
import { lessonLabel } from '../lesson-label'
import { plainLabel } from '../kr/plain-label'

const dicts: Record<'vi' | 'en', Record<string, string>> = { vi: viDict, en: enDict }

const NEW_LESSON_KEYS: [string, string][] = [
  ['numbers-mid', 'lessonNumbersMid'],
  ['numbers-edge', 'lessonNumbersEdge'],
  ['symbols-basic', 'lessonSymbolsBasic'],
  ['symbols-shift', 'lessonSymbolsShift'],
  ['numbers-real', 'lessonNumbersReal'],
  ['numpad-digits', 'lessonNumpadDigits'],
  ['numpad-math', 'lessonNumpadMath'],
]

describe('lessonLabel', () => {
  it('NUM-05 new lesson name keys exist and are non-empty in vi and en', () => {
    for (const [, key] of NEW_LESSON_KEYS) {
      for (const lang of ['vi', 'en'] as const) {
        expect(dicts[lang][key], `${lang}.${key}`).toBeTruthy()
      }
      expect(dicts.vi[key], key).not.toBe(dicts.en[key])
    }
  })

  it('NUM-05 new lessons are labelled from their i18n key in both languages', () => {
    for (const [id, key] of NEW_LESSON_KEYS) {
      const lesson = LESSONS.find((l) => l.id === id)
      expect(lesson, id).toBeDefined()
      for (const lang of ['vi', 'en'] as const) {
        const label = lessonLabel(lesson!, lang)
        expect(label, `${lang} ${id}`).toBe(plainLabel(dicts[lang][key]))
        expect(label.length, `${lang} ${id}`).toBeGreaterThan(0)
      }
      expect(lessonLabel(lesson!, 'vi')).not.toBe(lessonLabel(lesson!, 'en'))
    }
  })

  it('NUM-05 letter lessons keep their current labels', () => {
    for (let i = 0; i < 4; i++) {
      expect(lessonLabel(LESSONS[i], 'vi')).toBe(LESSONS[i].name)
      expect(lessonLabel(LESSONS[i], 'en')).toBe(LESSONS[i].name)
    }
    expect(lessonLabel(LESSONS[4], 'vi')).toBe(plainLabel(viDict.lessonAll))
    expect(lessonLabel(LESSONS[4], 'en')).toBe(plainLabel(enDict.lessonAll))
  })
})
