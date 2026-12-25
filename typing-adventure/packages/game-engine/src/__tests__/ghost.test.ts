import { describe, expect, it } from 'vitest'
import {
  GHOST_AVERAGE_WINDOW,
  GHOST_SOURCES,
  beatGhost,
  ghostIndex,
  resolveGhostWpm,
  supportsGhost,
} from '../ghost'
import { calculateResult, createInitialState, processKeypress } from '../engine'
import type { GameMode, GameResult, GameState, HistoryEntry, Level, UserRecord } from '../types'

const records = (best: Partial<Record<Level, number>> = {}): UserRecord => ({
  bestWpm: { easy: 0, medium: 0, hard: 0, ...best },
  bestAccuracy: { easy: 0, medium: 0, hard: 0 },
  bestScore: { easy: 0, medium: 0, hard: 0 },
  totalGames: 0,
  totalWords: 0,
  dayStreak: 0,
  lastPlayDate: null,
})

const entry = (level: Level, wpm: number): HistoryEntry => ({
  date: '2026-12-01T00:00:00.000Z',
  level,
  wpm,
  cps: wpm / 12,
  accuracy: 100,
  time: 30,
  wordCount: 10,
  score: 100,
  stars: 1,
  maxCombo: 5,
})

const result = (wpm: number): GameResult => ({
  wpm,
  cps: wpm / 12,
  accuracy: 100,
  score: 100,
  stars: 1,
  timeSeconds: 30,
  wordCount: 5,
  maxCombo: 5,
  mistakeMap: {},
})

const finished = (mode: GameMode): GameState => {
  const s = createInitialState(mode, 'easy', 5)
  return { ...s, currentIndex: s.text.length, isFinished: true }
}

describe('ghost', () => {
  it('GR-01 off returns null and best returns the level record', () => {
    const r = records({ easy: 25, medium: 40 })
    const h = [entry('easy', 30)]
    expect(resolveGhostWpm('off', 'easy', r, h)).toBeNull()
    expect(resolveGhostWpm('best', 'easy', r, h)).toBe(25)
    expect(resolveGhostWpm('best', 'medium', r, h)).toBe(40)
  })

  it('GR-01 best returns null when the level has no record', () => {
    expect(resolveGhostWpm('best', 'hard', records({ easy: 25 }), [])).toBeNull()
    expect(resolveGhostWpm('best', 'easy', records(), [entry('easy', 30)])).toBeNull()
  })

  it('GR-01 exposes the sources and average window', () => {
    expect([...GHOST_SOURCES]).toEqual(['off', 'best', 'average', 'last'])
    expect(GHOST_AVERAGE_WINDOW).toBe(5)
  })

  it('GR-02 last returns the newest entry of the same level', () => {
    const h = [entry('medium', 50), entry('easy', 22), entry('easy', 18)]
    expect(resolveGhostWpm('last', 'easy', records(), h)).toBe(22)
    expect(resolveGhostWpm('last', 'medium', records(), h)).toBe(50)
  })

  it('GR-02 average rounds the mean of up to 5 newest same-level entries', () => {
    const h = [
      entry('easy', 10),
      entry('hard', 90),
      entry('easy', 11),
      entry('easy', 12),
      entry('easy', 13),
      entry('easy', 15),
      entry('easy', 100),
    ]
    expect(resolveGhostWpm('average', 'easy', records(), h)).toBe(Math.round(61 / 5))
    expect(
      resolveGhostWpm('average', 'easy', records(), [entry('easy', 10), entry('easy', 11)]),
    ).toBe(11)
    expect(resolveGhostWpm('average', 'hard', records(), h)).toBe(90)
  })

  it('GR-02 last and average return null without a same-level entry with wpm > 0', () => {
    const h = [entry('medium', 50), entry('easy', 0)]
    expect(resolveGhostWpm('last', 'hard', records(), h)).toBeNull()
    expect(resolveGhostWpm('average', 'hard', records(), h)).toBeNull()
    expect(resolveGhostWpm('last', 'easy', records(), h)).toBeNull()
    expect(resolveGhostWpm('average', 'easy', records(), h)).toBeNull()
    expect(resolveGhostWpm('last', 'easy', records(), [])).toBeNull()
  })

  it('AC-06 last and average skip practice games before taking the window', () => {
    const practice = (wpm: number): HistoryEntry => ({ ...entry('easy', wpm), practice: true })
    const h = [
      practice(150),
      practice(150),
      entry('easy', 10),
      practice(150),
      practice(150),
      practice(150),
      entry('easy', 20),
    ]
    expect(resolveGhostWpm('last', 'easy', records(), h)).toBe(10)
    expect(resolveGhostWpm('average', 'easy', records(), h)).toBe(15)
    expect(resolveGhostWpm('last', 'easy', records(), [practice(150)])).toBeNull()
    expect(resolveGhostWpm('average', 'easy', records(), [practice(150)])).toBeNull()
  })

  it('GR-03 ghostIndex converts wpm and elapsed time to a clamped char index', () => {
    expect(ghostIndex(60, 2, 50)).toBe(10)
    expect(ghostIndex(60, 100, 50)).toBe(50)
    expect(ghostIndex(30, 1.9, 50)).toBe(4)
    expect(ghostIndex(60, 0, 50)).toBe(0)
    expect(ghostIndex(60, -3, 50)).toBe(0)
    expect(ghostIndex(0, 10, 50)).toBe(0)
    expect(ghostIndex(-20, 10, 50)).toBe(0)
  })

  it('GR-04 beatGhost is true only when the text is finished faster than the ghost', () => {
    const s = finished('classic')
    expect(beatGhost(s, result(31), 30)).toBe(true)
    expect(beatGhost(s, result(30), 30)).toBe(false)
    expect(beatGhost(s, result(29), 30)).toBe(false)
    expect(beatGhost(s, result(31), null)).toBe(false)
    expect(beatGhost(finished('lesson'), result(31), 30)).toBe(true)
  })

  it('GR-04 beatGhost is false for time attack and unfinished challenge', () => {
    expect(beatGhost(finished('timeAttack'), result(80), 30)).toBe(false)
    let s: GameState = { ...createInitialState('challenge', 'easy', 5), startTime: 0 }
    while (!s.isFinished) s = processKeypress(s, '#').newState
    expect(s.currentIndex).toBeLessThan(s.text.length)
    expect(beatGhost(s, { ...calculateResult(s, 1), wpm: 99 }, 30)).toBe(false)
  })

  it('GR-04 supportsGhost is false only for time attack', () => {
    expect(supportsGhost('classic')).toBe(true)
    expect(supportsGhost('lesson')).toBe(true)
    expect(supportsGhost('challenge')).toBe(true)
    expect(supportsGhost('timeAttack')).toBe(false)
  })
})
