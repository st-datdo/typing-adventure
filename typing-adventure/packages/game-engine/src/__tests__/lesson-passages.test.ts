import { beforeEach, describe, expect, it, vi } from 'vitest'

const loadPassages = () => import('../passages')
const loadWords = () => import('../words')
const loadEngine = () => import('../engine')

const PASSAGE_INDEX = 12
const PACK = ['zebra', 'yogurt', 'violin', 'walnut']

beforeEach(() => {
  vi.resetModules()
})

describe('LESSON_PASSAGES', () => {
  it('AC-02 has at least 5 different passages', async () => {
    const { LESSON_PASSAGES } = await loadPassages()
    expect(LESSON_PASSAGES.length).toBeGreaterThanOrEqual(5)
    expect(new Set(LESSON_PASSAGES).size).toBe(LESSON_PASSAGES.length)
  })

  it('AC-02 each passage has 45-55 words made of typeable characters', async () => {
    const { LESSON_PASSAGES } = await loadPassages()
    for (const passage of LESSON_PASSAGES) {
      const count = passage.split(' ').length
      expect(count, passage).toBeGreaterThanOrEqual(45)
      expect(count, passage).toBeLessThanOrEqual(55)
      expect(passage).toMatch(/^[a-z]+[,.]?( [a-z]+[,.]?)*$/)
      expect(passage).toContain(',')
      expect(passage.endsWith('.')).toBe(true)
    }
  })
})

describe('passage lesson', () => {
  it('AC-03 is appended at index 12 and uses the passages', async () => {
    const { LESSONS } = await loadWords()
    const { LESSON_PASSAGES } = await loadPassages()
    expect(LESSONS.findIndex((l) => l.id === 'passage')).toBe(PASSAGE_INDEX)
    expect(LESSONS[PASSAGE_INDEX].passages).toEqual(LESSON_PASSAGES)
    expect(LESSONS.filter((l) => l.passages)).toHaveLength(1)
  })

  it('AC-03 always gives one whole passage, whatever the word count or word pack', async () => {
    const { createInitialState } = await loadEngine()
    const { LESSON_PASSAGES } = await loadPassages()
    for (const count of [3, 30]) {
      for (const pack of [undefined, [], PACK]) {
        for (let run = 0; run < 10; run++) {
          const state = createInitialState('lesson', 'easy', count, PASSAGE_INDEX, 60, pack)
          expect(LESSON_PASSAGES).toContain(state.text)
          expect(state.wordBoundaries).toHaveLength(state.text.split(' ').length)
        }
      }
    }
  })

  it('AC-03 picks the first and the last passage with injected rand', async () => {
    const { LESSONS, generateLessonItems } = await loadWords()
    const { LESSON_PASSAGES } = await loadPassages()
    const lesson = LESSONS[PASSAGE_INDEX]
    expect(generateLessonItems(lesson, 3, () => 0).join(' ')).toBe(LESSON_PASSAGES[0])
    expect(generateLessonItems(lesson, 3, () => 0.9999).join(' ')).toBe(LESSON_PASSAGES.at(-1))
  })

  it('AC-03 other modes still use the word pack', async () => {
    const { createInitialState } = await loadEngine()
    const games = [
      createInitialState('classic', 'easy', 3, PASSAGE_INDEX, 60, PACK),
      createInitialState('challenge', 'easy', 3, PASSAGE_INDEX, 60, PACK),
    ]
    for (const { text } of games) {
      expect(text.split(' ')).toHaveLength(3)
      for (const word of text.split(' ')) expect(PACK).toContain(word)
    }
  })
})
