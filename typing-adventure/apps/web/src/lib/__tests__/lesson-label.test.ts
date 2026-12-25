import { describe, expect, it } from 'vitest'
import { LESSONS, getLessonGroups } from '@typing-adventure/game-engine'
import { vi as viDict, en as enDict } from '@typing-adventure/i18n'
import { lessonGoal, lessonGroupLabel, lessonLabel } from '../lesson-label'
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
  ['passage', 'lessonPassage'],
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

const GOAL_KEYS: Record<string, string> = {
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

describe('lesson goals and groups', () => {
  it('AC-04 every lesson has its own goal sentence in both languages', () => {
    expect(Object.keys(GOAL_KEYS).sort()).toEqual(LESSONS.map((l) => l.id).sort())
    for (const lang of ['vi', 'en'] as const) {
      const goals = LESSONS.map((lesson) => {
        const goal = lessonGoal(lesson, lang)
        expect(goal, `${lang} ${lesson.id}`).toBeTruthy()
        expect(goal, `${lang} ${lesson.id}`).toBe(dicts[lang][GOAL_KEYS[lesson.id]])
        return goal
      })
      expect(new Set(goals).size).toBe(LESSONS.length)
    }
  })

  it('AC-04 group titles follow the school grades', () => {
    const ids = getLessonGroups().map((g) => g.id)
    expect(ids.map((id) => lessonGroupLabel(id, 'vi'))).toEqual(['Lớp 3', 'Lớp 4', 'Luyện thêm'])
    expect(ids.map((id) => lessonGroupLabel(id, 'en'))).toEqual([
      'Grade 3',
      'Grade 4',
      'Extra practice',
    ])
  })
})
