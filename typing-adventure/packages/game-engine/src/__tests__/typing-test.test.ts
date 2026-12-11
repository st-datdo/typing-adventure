import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { GameState, Level } from '../types'

type Mod = typeof import('../typing-test')
let mod: Mod

beforeEach(async () => {
  vi.resetModules()
  mod = await import('../typing-test')
})

const LEVELS: Level[] = ['easy', 'medium', 'hard']

const withCounts = (correct: number, total: number): GameState => ({
  ...mod.createTypingTest('easy'),
  correctKeystrokes: correct,
  totalKeystrokes: total,
})

const best = (tier: 'bronze' | 'silver' | 'gold', netWpm: number, date = '2026-12-01') => ({
  tier,
  netWpm,
  accuracy: 95,
  date,
})

describe('typing test passages', () => {
  it('TC-01 createTypingTest returns the fixed passage of the level, identical on every call', () => {
    for (const level of LEVELS) {
      const a = mod.createTypingTest(level)
      const b = mod.createTypingTest(level)
      expect(a.text).toBe(mod.TYPING_TEST_PASSAGES[level])
      expect(b).toEqual(a)
    }
    const texts = new Set(LEVELS.map((l) => mod.createTypingTest(l).text))
    expect(texts.size).toBe(3)
  })

  it('TC-01 passages are lowercase words separated by single spaces and at least 500 chars', () => {
    for (const level of LEVELS) {
      const text = mod.TYPING_TEST_PASSAGES[level]
      expect(text).toMatch(/^[a-z]+( [a-z]+)*$/)
      expect(text.length).toBeGreaterThanOrEqual(500)
    }
  })

  it('TC-01 initial state is a fresh 60 second run on the passage', () => {
    expect(mod.TYPING_TEST_SECONDS).toBe(60)
    for (const level of LEVELS) {
      const s = mod.createTypingTest(level)
      expect(s.level).toBe(level)
      expect(s.currentIndex).toBe(0)
      expect(s.startTime).toBeNull()
      expect(s.isFinished).toBe(false)
      expect(s.totalKeystrokes).toBe(0)
      expect(s.correctKeystrokes).toBe(0)
      expect(s.timeAttackDuration).toBe(60)
      expect(s.timeRemaining).toBe(60)
      expect(s.wordBoundaries[0].startIndex).toBe(0)
      expect(s.wordBoundaries.map((b) => b.word).join(' ')).toBe(s.text)
    }
  })
})

describe('scoreTypingTest', () => {
  it('TC-02 net WPM subtracts errors from correct chars, accuracy is rounded percent', () => {
    const r = mod.scoreTypingTest(withCounts(110, 120), 60)
    expect(r.netWpm).toBe(20)
    expect(r.accuracy).toBe(92)
    expect(r.errors).toBe(10)
    expect(r.seconds).toBe(60)
  })

  it('TC-02 scales by elapsed time and caps elapsed at 60 seconds', () => {
    expect(mod.scoreTypingTest(withCounts(110, 120), 30).netWpm).toBe(40)
    const late = mod.scoreTypingTest(withCounts(110, 120), 90)
    expect(late.netWpm).toBe(20)
    expect(late.seconds).toBe(60)
  })

  it('TC-02 rounds net WPM to the nearest integer', () => {
    expect(mod.scoreTypingTest(withCounts(103, 103), 60).netWpm).toBe(21)
    expect(mod.scoreTypingTest(withCounts(102, 102), 60).netWpm).toBe(20)
  })

  it('TC-02 more errors than correct chars gives net WPM 0', () => {
    const r = mod.scoreTypingTest(withCounts(10, 30), 60)
    expect(r.netWpm).toBe(0)
    expect(r.accuracy).toBe(33)
  })

  it('TC-02 no keystrokes gives net WPM 0 and accuracy 0', () => {
    const r = mod.scoreTypingTest(withCounts(0, 0), 60)
    expect(r.netWpm).toBe(0)
    expect(r.accuracy).toBe(0)
  })

  it('TC-02 zero or negative elapsed time gives net WPM 0', () => {
    expect(mod.scoreTypingTest(withCounts(50, 50), 0).netWpm).toBe(0)
    expect(mod.scoreTypingTest(withCounts(50, 50), -5).netWpm).toBe(0)
    expect(mod.scoreTypingTest(withCounts(50, 50), 0).accuracy).toBe(100)
  })
})

describe('getTypingTestTier', () => {
  it('TC-03 exposes the tier table and minimum accuracy', () => {
    expect(mod.TYPING_TEST_MIN_ACCURACY).toBe(90)
    expect(mod.TYPING_TEST_TIERS).toEqual({
      easy: { bronze: 10, silver: 15, gold: 20 },
      medium: { bronze: 8, silver: 12, gold: 15 },
      hard: { bronze: 5, silver: 8, gold: 10 },
    })
  })

  it('TC-03 easy thresholds are inclusive', () => {
    expect(mod.getTypingTestTier('easy', 9, 100)).toBeNull()
    expect(mod.getTypingTestTier('easy', 10, 90)).toBe('bronze')
    expect(mod.getTypingTestTier('easy', 14, 100)).toBe('bronze')
    expect(mod.getTypingTestTier('easy', 15, 90)).toBe('silver')
    expect(mod.getTypingTestTier('easy', 19, 100)).toBe('silver')
    expect(mod.getTypingTestTier('easy', 20, 90)).toBe('gold')
    expect(mod.getTypingTestTier('easy', 80, 100)).toBe('gold')
  })

  it('TC-03 medium and hard use their own thresholds', () => {
    expect(mod.getTypingTestTier('medium', 7, 100)).toBeNull()
    expect(mod.getTypingTestTier('medium', 8, 95)).toBe('bronze')
    expect(mod.getTypingTestTier('medium', 12, 95)).toBe('silver')
    expect(mod.getTypingTestTier('medium', 15, 95)).toBe('gold')
    expect(mod.getTypingTestTier('hard', 4, 100)).toBeNull()
    expect(mod.getTypingTestTier('hard', 5, 90)).toBe('bronze')
    expect(mod.getTypingTestTier('hard', 8, 90)).toBe('silver')
    expect(mod.getTypingTestTier('hard', 10, 90)).toBe('gold')
  })

  it('TC-03 accuracy below 90 gives no tier even with high WPM', () => {
    expect(mod.getTypingTestTier('easy', 80, 89)).toBeNull()
    expect(mod.getTypingTestTier('hard', 50, 0)).toBeNull()
  })
})

describe('recordTypingTestBest', () => {
  it('TC-04 stores the first tiered result for a level', () => {
    const next = mod.recordTypingTestBest({}, 'easy', best('bronze', 11))
    expect(next).toEqual({ easy: best('bronze', 11) })
  })

  it('TC-04 a higher tier replaces a lower one, a lower tier never downgrades', () => {
    const silver = mod.recordTypingTestBest({}, 'easy', best('silver', 16))
    const gold = mod.recordTypingTestBest(silver, 'easy', best('gold', 20, '2026-12-05'))
    expect(gold.easy).toEqual(best('gold', 20, '2026-12-05'))
    const kept = mod.recordTypingTestBest(gold, 'easy', best('bronze', 12, '2026-12-09'))
    expect(kept.easy).toEqual(best('gold', 20, '2026-12-05'))
  })

  it('TC-04 same tier keeps the higher net WPM', () => {
    const a = mod.recordTypingTestBest({}, 'medium', best('silver', 12))
    const b = mod.recordTypingTestBest(a, 'medium', best('silver', 14, '2026-12-03'))
    expect(b.medium).toEqual(best('silver', 14, '2026-12-03'))
    const c = mod.recordTypingTestBest(b, 'medium', best('silver', 13, '2026-12-04'))
    expect(c.medium).toEqual(best('silver', 14, '2026-12-03'))
  })

  it('TC-04 a result without tier is ignored', () => {
    const start = { easy: best('bronze', 10) }
    const next = mod.recordTypingTestBest(start, 'easy', {
      tier: null,
      netWpm: 30,
      accuracy: 80,
      date: '2026-12-09',
    })
    expect(next).toEqual({ easy: best('bronze', 10) })
    const empty = mod.recordTypingTestBest({}, 'hard', {
      tier: null,
      netWpm: 3,
      accuracy: 95,
      date: '2026-12-09',
    })
    expect(empty).toEqual({})
  })

  it('TC-04 other levels stay unchanged and the input is not mutated', () => {
    const start = { easy: best('gold', 25), hard: best('bronze', 5) }
    const snapshot = JSON.parse(JSON.stringify(start))
    const next = mod.recordTypingTestBest(start, 'medium', best('silver', 12))
    expect(next).toEqual({ ...snapshot, medium: best('silver', 12) })
    expect(start).toEqual(snapshot)
    expect(next).not.toBe(start)
  })
})

describe('canTakeTypingTest', () => {
  it('TC-05 only the big age group may take the test', () => {
    expect(mod.canTakeTypingTest('big')).toBe(true)
    expect(mod.canTakeTypingTest('kid')).toBe(false)
    expect(mod.canTakeTypingTest('little')).toBe(false)
    expect(mod.canTakeTypingTest(null)).toBe(false)
  })
})
