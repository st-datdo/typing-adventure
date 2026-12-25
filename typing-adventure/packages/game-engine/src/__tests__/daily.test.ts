import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  DAILY_TZ_OFFSET_MINUTES,
  DAILY_WORD_COUNT,
  getDailyKey,
  getDailyText,
  getWeekDayKeys,
  replayDailyRun,
} from '../daily'
import { calculateResult, createStateFromCustomText, processKeypress } from '../engine'
import { WORDS } from '../words'

type KeyEvent = { k: string; t: number }

function typeAll(text: string, start = 1000, step = 200): KeyEvent[] {
  return [...text].map((k, i) => ({ k, t: start + i * step }))
}

function manualResult(text: string, keys: KeyEvent[], finishT: number) {
  let state = createStateFromCustomText(text, 'medium')
  for (const key of keys) {
    if (state.isFinished) break
    state = processKeypress(state, key.k).newState
  }
  return calculateResult(state, (finishT - keys[0].t) / 1000)
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('daily keys', () => {
  it('DC-01: day key follows UTC+7', () => {
    expect(DAILY_TZ_OFFSET_MINUTES).toBe(420)
    expect(getDailyKey(new Date('2026-12-10T16:59:59Z'))).toBe('2026-12-10')
    expect(getDailyKey(new Date('2026-12-10T17:00:00Z'))).toBe('2026-12-11')
    expect(getDailyKey(new Date('2026-12-31T17:30:00Z'))).toBe('2027-01-01')
  })

  it('DC-01: week keys run Monday to Sunday of the week containing the day', () => {
    const week = [
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
    ]
    expect(getWeekDayKeys('2026-12-11')).toEqual(week)
    expect(getWeekDayKeys('2026-12-07')).toEqual(week)
    expect(getWeekDayKeys('2026-12-13')).toEqual(week)
    expect(getWeekDayKeys('2026-12-14')[0]).toBe('2026-12-14')
  })

  it('DC-01: week keys cross a year boundary', () => {
    expect(getWeekDayKeys('2027-01-01')).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ])
  })
})

describe('getDailyText', () => {
  it('DC-02: same day key gives the same text regardless of Math.random', () => {
    const spy = vi.spyOn(Math, 'random').mockReturnValue(0)
    const first = getDailyText('2026-12-11')
    spy.mockReturnValue(0.999)
    const second = getDailyText('2026-12-11')
    expect(second).toBe(first)
  })

  it('DC-02: text has DAILY_WORD_COUNT distinct words from easy and medium pools', () => {
    expect(DAILY_WORD_COUNT).toBe(15)
    const pool = new Set([...WORDS.easy, ...WORDS.medium])
    for (const day of ['2026-12-11', '2027-01-01', '2026-02-28']) {
      const text = getDailyText(day)
      const words = text.split(' ')
      expect(words).toHaveLength(15)
      expect(new Set(words).size).toBe(15)
      expect(words.every((w) => pool.has(w))).toBe(true)
      expect(text).toBe(words.join(' '))
    }
  })

  it('DC-02: consecutive days get different texts', () => {
    const days = getWeekDayKeys('2026-12-11')
    const texts = days.map(getDailyText)
    for (let i = 1; i < texts.length; i++) {
      expect(texts[i]).not.toBe(texts[i - 1])
    }
  })
})

describe('replayDailyRun', () => {
  const text = 'cat dog sun'

  it('DC-03: a perfect run matches processKeypress + calculateResult', () => {
    const keys = typeAll(text)
    const result = replayDailyRun(text, keys)
    expect(result).toEqual(manualResult(text, keys, keys[keys.length - 1].t))
    expect(result?.accuracy).toBe(100)
    expect(result?.timeSeconds).toBe(2)
  })

  it('DC-03: a run with mistakes matches processKeypress + calculateResult', () => {
    const correct = typeAll(text)
    const keys: KeyEvent[] = [
      ...correct.slice(0, 2),
      { k: 'x', t: correct[1].t + 50 },
      { k: 'q', t: correct[1].t + 100 },
      ...correct.slice(2),
    ]
    const result = replayDailyRun(text, keys)
    expect(result).toEqual(manualResult(text, keys, keys[keys.length - 1].t))
    expect(result?.accuracy).toBe(85)
    expect(result?.mistakeMap).toEqual({ t: 2 })
  })

  it('AC-07: a run with mistakes keeps its fixed numbers', () => {
    const fixedText = 'cat dog sun moon tree'
    const correct = typeAll(fixedText, 1000, 250)
    const keys: KeyEvent[] = [
      ...correct.slice(0, 5),
      { k: 'x', t: correct[4].t + 50 },
      { k: 'q', t: correct[4].t + 100 },
      ...correct.slice(5, 12),
      { k: 'z', t: correct[11].t + 50 },
      ...correct.slice(12),
    ]
    expect(replayDailyRun(fixedText, keys)).toEqual({
      wpm: 50,
      cps: 4.2,
      accuracy: 88,
      score: 298,
      stars: 2,
      timeSeconds: 5,
      wordCount: 5,
      maxCombo: 9,
      mistakeMap: { o: 2, m: 1 },
    })
  })

  it('DC-03: keys after the text is finished are ignored', () => {
    const keys = typeAll(text)
    const last = keys[keys.length - 1].t
    const withExtra = [...keys, { k: 'z', t: last + 5000 }, { k: 'z', t: last + 9000 }]
    expect(replayDailyRun(text, withExtra)).toEqual(replayDailyRun(text, keys))
  })

  it('DC-03: incomplete run returns null', () => {
    expect(replayDailyRun(text, typeAll(text).slice(0, -1))).toBeNull()
    expect(replayDailyRun(text, [])).toBeNull()
  })

  it('DC-03: decreasing timestamps return null', () => {
    const keys = typeAll(text)
    keys[4] = { ...keys[4], t: keys[3].t - 1 }
    expect(replayDailyRun(text, keys)).toBeNull()
  })

  it('DC-03: zero elapsed time returns null', () => {
    const keys = [...text].map((k) => ({ k, t: 5000 }))
    expect(replayDailyRun(text, keys)).toBeNull()
  })
})
