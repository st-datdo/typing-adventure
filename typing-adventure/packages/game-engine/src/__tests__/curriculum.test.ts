import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getKeyGuide } from '../keyboard'

const loadCurriculum = () => import('../curriculum')
const loadWords = () => import('../words')

beforeEach(() => {
  vi.resetModules()
})

describe('getLessonGroups', () => {
  it('AC-04 follows the grade 3, grade 4 and extra order', async () => {
    const { getLessonGroups } = await loadCurriculum()
    expect(getLessonGroups().map((g) => [g.id, g.lessons.map((l) => l.lesson.id)])).toEqual([
      ['grade3', ['home', 'top', 'bottom', 'home-top', 'all']],
      ['grade4', ['numbers-mid', 'numbers-edge', 'passage']],
      [
        'extra',
        [
          'symbols-basic',
          'symbols-shift',
          'numbers-real',
          'numpad-digits',
          'numpad-math',
          'telex-letters',
          'telex-tones',
          'telex-words',
        ],
      ],
    ])
  })

  it('AC-04 puts every lesson in exactly one group with its original index', async () => {
    const { getLessonGroups } = await loadCurriculum()
    const { LESSONS } = await loadWords()
    const entries = getLessonGroups().flatMap((g) => g.lessons)
    expect(entries.map((e) => e.index).sort((a, b) => a - b)).toEqual(LESSONS.map((_, i) => i))
    for (const { index, lesson } of entries) expect(lesson).toBe(LESSONS[index])
  })
})

describe('grade 4 number row', () => {
  it('AC-01 the two number lessons cover 0-9 with a finger on the main keyboard', async () => {
    const { getLessonGroups } = await loadCurriculum()
    const grade4 = getLessonGroups().find((g) => g.id === 'grade4')!
    const numberLessons = grade4.lessons.filter((l) => /^[0-9]+$/.test(l.lesson.chars))
    expect(numberLessons.map((l) => l.lesson.id)).toEqual(['numbers-mid', 'numbers-edge'])
    const digits = numberLessons.flatMap((l) => [...l.lesson.chars])
    expect([...digits].sort()).toEqual([...'0123456789'])
    for (const ch of digits) {
      const guide = getKeyGuide(ch)
      expect(guide?.finger, ch).toBeTruthy()
      expect(guide?.zone, ch).toBe('main')
    }
  })

  it('AC-01 no other lesson drills only the main number row', async () => {
    const { LESSONS } = await loadWords()
    const ids = LESSONS.filter((l) => /^[0-9]+$/.test(l.chars) && l.keypad !== 'numpad')
    expect(ids.map((l) => l.id)).toEqual(['numbers-mid', 'numbers-edge'])
  })
})
