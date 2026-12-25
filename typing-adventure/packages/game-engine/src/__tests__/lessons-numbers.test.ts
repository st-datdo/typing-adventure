import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { LessonDef } from '../types'

const loadWords = () => import('../words')
const loadEngine = () => import('../engine')

const NEW_IDS = [
  'numbers-mid',
  'numbers-edge',
  'symbols-basic',
  'symbols-shift',
  'numbers-real',
  'numpad-digits',
  'numpad-math',
]

const LAST_NUMBER_LESSON = 5 + NEW_IDS.length

const nonLetters = (item: string) => [...item].filter((ch) => !/[a-z]/.test(ch))

beforeEach(() => {
  vi.resetModules()
})

describe('NUM lessons list', () => {
  it('NUM-01 keeps the 5 letter lessons unchanged at index 0-4', async () => {
    const { LESSONS } = await loadWords()
    expect(LESSONS.slice(0, 5).map((l) => [l.name, l.chars])).toEqual([
      ['Home Row', 'asdfghjkl'],
      ['Top Row', 'qwertyuiop'],
      ['Bottom Row', 'zxcvbnm'],
      ['Home + Top', 'asdfghjklqwertyuiop'],
      ['All', 'abcdefghijklmnopqrstuvwxyz'],
    ])
  })

  it('NUM-01 keeps the 7 number/symbol/numpad lessons in order at index 5-11', async () => {
    const { LESSONS } = await loadWords()
    expect(LESSONS.slice(5, LAST_NUMBER_LESSON).map((l) => l.id)).toEqual(NEW_IDS)
    expect(LESSONS.slice(LAST_NUMBER_LESSON).map((l) => l.id)).toEqual([
      'passage',
      'telex-letters',
      'telex-tones',
      'telex-words',
    ])
  })

  it('NUM-01 number row lessons follow 3-8 then 1 2 9 0', async () => {
    const { LESSONS } = await loadWords()
    const byId = (id: string) => LESSONS.find((l) => l.id === id) as LessonDef
    expect(byId('numbers-mid').chars).toBe('345678')
    expect(byId('numbers-edge').chars).toBe('1290')
  })

  it('NUM-01 only the two numpad lessons use the numpad keypad', async () => {
    const { LESSONS } = await loadWords()
    const numpad = LESSONS.filter((l) => l.keypad === 'numpad').map((l) => l.id)
    expect(numpad).toEqual(['numpad-digits', 'numpad-math'])
  })
})

describe('NUM lesson content', () => {
  it('NUM-02 every new lesson yields wordCount items built from its own chars', async () => {
    const { LESSONS } = await loadWords()
    const { createInitialState } = await loadEngine()
    for (let i = 5; i < 12; i++) {
      const lesson = LESSONS[i]
      for (let run = 0; run < 20; run++) {
        const state = createInitialState('lesson', 'easy', 10, i)
        const items = state.text.split(' ')
        expect(items, lesson.id).toHaveLength(10)
        for (const item of items) {
          expect(item.length, `${lesson.id}: "${item}"`).toBeGreaterThan(0)
          expect(
            [...item].some((ch) => lesson.chars.includes(ch)),
            `${lesson.id}: "${item}" has no lesson char`,
          ).toBe(true)
          for (const ch of nonLetters(item)) {
            expect(lesson.chars, `${lesson.id}: "${item}"`).toContain(ch)
          }
        }
      }
    }
  })

  it('NUM-02 number row lessons never fall back to plain words', async () => {
    const { LESSONS } = await loadWords()
    const { createInitialState } = await loadEngine()
    for (const id of ['numbers-mid', 'numbers-edge', 'numpad-digits']) {
      const index = LESSONS.findIndex((l) => l.id === id)
      const state = createInitialState('lesson', 'easy', 10, index)
      expect(state.text, id).toMatch(/^[0-9 ]+$/)
    }
  })

  it('NUM-02 drill lessons pick items from their drills with injected rand', async () => {
    const { LESSONS, generateLessonItems } = await loadWords()
    const withDrills = LESSONS.filter((l) => l.drills && l.drills.length > 0)
    expect(withDrills.map((l) => l.id)).toContain('numbers-real')
    for (const lesson of withDrills) {
      const items = generateLessonItems(lesson, 6, () => 0)
      expect(items, lesson.id).toEqual(Array(6).fill(lesson.drills![0]))
    }
  })

  it('NUM-02 numbers-real drills cover math, phone numbers and dates', async () => {
    const { LESSONS } = await loadWords()
    const drills = LESSONS.find((l) => l.id === 'numbers-real')?.drills ?? []
    expect(drills).toContain('12+7=19')
    expect(drills.some((d) => /^0\d{3}-\d{3}-\d{3}$/.test(d))).toBe(true)
    expect(drills.some((d) => /^\d{2}\/\d{2}\/\d{4}$/.test(d))).toBe(true)
  })
})
