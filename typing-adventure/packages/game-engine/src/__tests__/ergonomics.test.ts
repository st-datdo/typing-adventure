import { describe, expect, it } from 'vitest'
import {
  BREAK_MINUTE_OPTIONS,
  DEFAULT_BREAK_MINUTES,
  INTRO_DEMO_REPEATS,
  getLessonIntro,
  isBreakDue,
  normalizeBreakMinutes,
} from '../index'

describe('ergonomics: lesson intro', () => {
  it('ER-01 lesson 0 introduces the home row keys in order', () => {
    expect(getLessonIntro(0).newKeys).toEqual(['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'])
  })

  it('ER-01 lessons 1 and 2 introduce only keys not seen before', () => {
    expect(getLessonIntro(1).newKeys).toEqual(['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'])
    expect(getLessonIntro(2).newKeys).toEqual(['z', 'x', 'c', 'v', 'b', 'n', 'm'])
  })

  it('ER-01 review lessons have no new keys and an empty demo', () => {
    expect(getLessonIntro(3)).toEqual({ newKeys: [], demo: [] })
    expect(getLessonIntro(4)).toEqual({ newKeys: [], demo: [] })
  })

  it('ER-01 demo repeats each key 3 times by default with its finger', () => {
    expect(INTRO_DEMO_REPEATS).toBe(3)
    const { demo } = getLessonIntro(0)
    expect(demo).toHaveLength(27)
    expect(demo.slice(0, 4)).toEqual([
      { key: 'a', finger: 'left-pinky' },
      { key: 'a', finger: 'left-pinky' },
      { key: 'a', finger: 'left-pinky' },
      { key: 's', finger: 'left-ring' },
    ])
    expect(demo.slice(9, 12)).toEqual([
      { key: 'f', finger: 'left-index' },
      { key: 'f', finger: 'left-index' },
      { key: 'f', finger: 'left-index' },
    ])
    const jSteps = demo.slice(18, 21)
    expect(jSteps.every((s) => s.key === 'j' && s.finger === 'right-index')).toBe(true)
  })

  it('ER-01 custom repeats count', () => {
    const { demo } = getLessonIntro(2, 1)
    expect(demo.map((s) => s.key)).toEqual(['z', 'x', 'c', 'v', 'b', 'n', 'm'])
    expect(demo[0]).toEqual({ key: 'z', finger: 'left-pinky' })
    expect(demo[6]).toEqual({ key: 'm', finger: 'right-index' })
  })

  it('ER-01 out-of-range or non-integer index falls back to lesson 0', () => {
    const first = getLessonIntro(0)
    expect(getLessonIntro(-1)).toEqual(first)
    expect(getLessonIntro(99)).toEqual(first)
    expect(getLessonIntro(1.5)).toEqual(first)
    expect(getLessonIntro(Number.NaN)).toEqual(first)
  })
})

describe('ergonomics: break reminder', () => {
  it('ER-02 due exactly at the minute limit', () => {
    expect(isBreakDue(1199, 20)).toBe(false)
    expect(isBreakDue(1200, 20)).toBe(true)
    expect(isBreakDue(5000, 20)).toBe(true)
    expect(isBreakDue(899, 15)).toBe(false)
    expect(isBreakDue(900, 15)).toBe(true)
  })

  it('ER-02 zero minutes means off', () => {
    expect(isBreakDue(0, 0)).toBe(false)
    expect(isBreakDue(100000, 0)).toBe(false)
  })

  it('ER-03 options and default', () => {
    expect(BREAK_MINUTE_OPTIONS).toEqual([0, 15, 20, 30])
    expect(DEFAULT_BREAK_MINUTES).toBe(20)
  })

  it('ER-03 normalizeBreakMinutes keeps allowed values', () => {
    for (const v of [0, 15, 20, 30]) expect(normalizeBreakMinutes(v)).toBe(v)
  })

  it('ER-03 normalizeBreakMinutes falls back to 20 for anything else', () => {
    for (const v of [7, -15, 25, 1.5, '15', null, undefined, Number.NaN, {}]) {
      expect(normalizeBreakMinutes(v)).toBe(20)
    }
  })
})
