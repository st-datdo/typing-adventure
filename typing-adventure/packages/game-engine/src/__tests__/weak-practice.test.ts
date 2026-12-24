import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  CAMPAIGN_WORDS,
  LESSONS,
  WORDS,
  computeWordBoundaries,
  createWeakPracticeState,
  generateWeakKeyWords,
} from '../index'
import type { Level } from '../index'

const LEVELS: Level[] = ['easy', 'medium', 'hard']
const LETTERS = [...'abcdefghijklmnopqrstuvwxyz']

function seeded(seed: number): () => number {
  let s = seed
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648
    return s / 2147483648
  }
}

function hasAdjacentRepeat(words: string[]): boolean {
  return words.some((w, i) => i > 0 && w === words[i - 1])
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('generateWeakKeyWords letters', () => {
  for (const level of LEVELS) {
    it(`AC-01 every a-z key gets 10 known words containing it (${level})`, () => {
      const pool = new Set([...WORDS[level], ...CAMPAIGN_WORDS])
      LETTERS.forEach((key, i) => {
        const words = generateWeakKeyWords([key], 10, level, seeded(i + 1))
        expect(words).toHaveLength(10)
        for (const word of words) {
          expect(word).toContain(key)
          expect(pool.has(word)).toBe(true)
        }
      })
    })
  }

  it.each(['q', 'z'])('AC-01 %s is practised at the easy level without repeats', (key) => {
    const words = generateWeakKeyWords([key], 10, 'easy', seeded(7))
    expect(words).toHaveLength(10)
    expect(words.every((w) => w.includes(key))).toBe(true)
    expect(hasAdjacentRepeat(words)).toBe(false)
  })

  it('capital keys give words starting with that capital', () => {
    for (const key of ['A', 'X']) {
      const words = generateWeakKeyWords([key], 10, 'easy', seeded(3))
      expect(words).toHaveLength(10)
      for (const word of words) expect(word).toMatch(new RegExp(`^${key}[a-z]+$`))
    }
  })
})

describe('generateWeakKeyWords digits and symbols', () => {
  const lessonKeys = [
    ...new Set(LESSONS.filter((l) => !/^[a-z]+$/.test(l.chars)).flatMap((l) => [...l.chars])),
  ]

  it.each(['7', ';'])('AC-02 %s is in every word', (key) => {
    const words = generateWeakKeyWords([key], 10, 'easy', seeded(4))
    expect(words).toHaveLength(10)
    expect(words.every((w) => w.includes(key))).toBe(true)
  })

  it.each(lessonKeys)('AC-02 lesson key %s is in every word and kept in the text', (key) => {
    const words = generateWeakKeyWords([key], 10, 'easy', seeded(11))
    expect(words).toHaveLength(10)
    expect(words.every((w) => w.includes(key) && !/\s/.test(w))).toBe(true)
    expect(hasAdjacentRepeat(words)).toBe(false)

    const state = createWeakPracticeState([key], 'easy', 10, seeded(11))
    expect(state.text).toBe(words.join(' '))
    expect(state.wordBoundaries).toEqual(computeWordBoundaries(state.text))
    expect(state.gameMode).toBe('classic')
    expect(state.level).toBe('easy')
  })

  it('AC-02 digit words are groups of 2 or 3 digits', () => {
    for (const word of generateWeakKeyWords(['7'], 50, 'easy', seeded(5))) {
      expect(word).toMatch(/^\d{2,3}$/)
    }
  })

  it('AC-02 a symbol missing from every drill is attached to a word', () => {
    for (const word of generateWeakKeyWords(['%'], 10, 'easy', seeded(5))) {
      expect(word).toMatch(/^[a-z]+%$/)
    }
  })
})

describe('several or no weak keys', () => {
  it('AC-03 covers every weak key even when wordCount is smaller', () => {
    const keys = ['q', 'z', '7', ';', 'a']
    const { text } = createWeakPracticeState(keys, 'easy', 3, seeded(2))
    const words = text.split(' ')
    expect(words.length).toBeGreaterThanOrEqual(5)
    for (const key of keys) expect(text).toContain(key)
    for (const word of words) expect(keys.some((k) => word.includes(k))).toBe(true)
  })

  it('AC-03 ignores duplicate and invalid keys', () => {
    const words = generateWeakKeyWords(['7', '7', '', ' ', 'ab', 'q'], 2, 'easy', seeded(2))
    expect(words[0]).toContain('7')
    expect(words[1]).toContain('q')
  })

  it.each([{ keys: [] as string[] }, { keys: ['', ' '] }])(
    'AC-04 $keys falls back to the level words',
    ({ keys }) => {
      for (const level of LEVELS) {
        const words = generateWeakKeyWords(keys, 12, level, seeded(9))
        expect(words).toHaveLength(12)
        for (const word of words) expect(WORDS[level]).toContain(word)
        const { text } = createWeakPracticeState(keys, level, 12, seeded(9))
        expect(text).toBe(words.join(' '))
      }
    },
  )
})

describe('purity', () => {
  const keys = ['q', '7', ';', 'A', 'X', '%', 'e']

  it('AC-05 same rand sequence gives the same words and Math.random is not used', () => {
    const spy = vi.spyOn(Math, 'random')
    const first = generateWeakKeyWords(keys, 30, 'medium', seeded(42))
    expect(generateWeakKeyWords(keys, 30, 'medium', seeded(42))).toEqual(first)
    createWeakPracticeState(keys, 'medium', 30, seeded(42))
    expect(spy).not.toHaveBeenCalled()
  })

  it.each([0, 1])('AC-05 terminates with valid words when rand is always %d', (value) => {
    for (const list of [keys, ...keys.map((k) => [k]), []]) {
      const words = generateWeakKeyWords(list, 20, 'easy', () => value)
      expect(words).toHaveLength(20)
      for (const word of words) {
        expect(word).not.toContain('undefined')
        expect(word.length).toBeGreaterThan(0)
      }
      expect(hasAdjacentRepeat(words)).toBe(false)
    }
  })
})
