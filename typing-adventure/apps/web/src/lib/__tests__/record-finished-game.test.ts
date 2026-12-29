import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  LESSONS,
  calculateResult,
  createInitialState,
  getDailyKey,
  processKeypress,
} from '@typing-adventure/game-engine'
import type { GameResult } from '@typing-adventure/game-engine'

type RecordsMod = typeof import('../../stores/records-store')
type DailyGoalMod = typeof import('../../stores/daily-goal-store')
type RecordMod = typeof import('../record-finished-game')

let recordsMod: RecordsMod
let dailyGoalMod: DailyGoalMod
let recordMod: RecordMod

const records = () => recordsMod.useRecordsStore.getState()

const finished = (accuracy: number): GameResult => ({
  wpm: 12,
  cps: 1,
  accuracy,
  score: 340,
  stars: 2,
  timeSeconds: 25,
  wordCount: 5,
  maxCombo: 9,
  mistakeMap: {},
})

const countOf = (id: string) => records().unlockedAchievements.filter((a) => a === id).length

describe('recordFinishedGame', () => {
  beforeEach(async () => {
    vi.resetModules()
    const mem = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
      removeItem: (k: string) => void mem.delete(k),
      clear: () => mem.clear(),
      key: () => null,
      length: 0,
    })
    vi.stubGlobal('window', { localStorage })
    recordsMod = await import('../../stores/records-store')
    dailyGoalMod = await import('../../stores/daily-goal-store')
    recordMod = await import('../record-finished-game')
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('AC-01 saves the first game and unlocks first_game right away', () => {
    const unlocked = recordMod.recordFinishedGame('easy', finished(90))

    expect(records().records.totalGames).toBe(1)
    expect(records().records.totalWords).toBe(5)
    expect(records().records.bestWpm.easy).toBe(12)
    expect(records().records.bestAccuracy.easy).toBe(90)
    expect(records().records.bestScore.easy).toBe(340)
    expect(records().history).toEqual([
      {
        date: expect.any(String),
        level: 'easy',
        wpm: 12,
        cps: 1,
        accuracy: 90,
        time: 25,
        wordCount: 5,
        score: 340,
        stars: 2,
        maxCombo: 9,
      },
    ])
    expect(records().unlockedAchievements).toEqual(['first_game'])
    expect(unlocked).toEqual(['first_game'])
  })

  it('AC-02 unlocks perfect right after a first game with accuracy 100', () => {
    const unlocked = recordMod.recordFinishedGame('easy', finished(100))

    expect(records().unlockedAchievements).toContain('perfect')
    expect(unlocked).toContain('perfect')
  })

  it('AC-02 does not unlock perfect with accuracy 99', () => {
    const unlocked = recordMod.recordFinishedGame('easy', finished(99))

    expect(records().history).toHaveLength(1)
    expect(records().unlockedAchievements).not.toContain('perfect')
    expect(unlocked).not.toContain('perfect')
  })

  it('AC-03 unlocks each achievement once across two qualifying games', () => {
    const first = recordMod.recordFinishedGame('easy', finished(100))
    const second = recordMod.recordFinishedGame('easy', finished(100))

    expect(records().records.totalGames).toBe(2)
    expect(first).toEqual(expect.arrayContaining(['first_game', 'perfect']))
    expect(second).not.toContain('first_game')
    expect(second).not.toContain('perfect')
    expect(countOf('first_game')).toBe(1)
    expect(countOf('perfect')).toBe(1)
  })

  it('AC-05 unlocks goal_3 when the daily goal streak is 3', () => {
    const { useDailyGoalStore } = dailyGoalMod
    useDailyGoalStore.setState((s) => ({ progress: { ...s.progress, goalStreak: 3 } }))

    const unlocked = recordMod.recordFinishedGame('easy', finished(90))

    expect(records().unlockedAchievements).toContain('goal_3')
    expect(unlocked).toContain('goal_3')
  })

  it('AC-06 checks achievements against the state read after addHistory and updateRecords', () => {
    const snapshot = records()

    const unlocked = recordMod.recordFinishedGame('hard', { ...finished(100), wpm: 40 })

    expect(snapshot.records.totalGames).toBe(0)
    expect(snapshot.history).toEqual([])
    expect(unlocked).toEqual(['first_game', 'wpm_20', 'wpm_40', 'perfect'])
  })

  it('AC-07 regression: games_10 unlocks on the tenth game, not one game late', () => {
    const unlocks = Array.from({ length: 11 }, () =>
      recordMod.recordFinishedGame('easy', finished(90)),
    )

    expect(unlocks.findIndex((ids) => ids.includes('games_10'))).toBe(9)
    expect(countOf('games_10')).toBe(1)
  })

  it('AC-07 a finished passage is stored with the numbers computed by the engine', () => {
    const passageIndex = LESSONS.findIndex((l) => l.id === 'passage')
    let state = createInitialState('lesson', 'easy', 5, passageIndex)
    state = processKeypress(state, '#').newState
    for (const ch of state.text) state = processKeypress(state, ch).newState
    expect(state.isFinished).toBe(true)

    const result = calculateResult(state, 120)
    recordMod.recordFinishedGame('easy', result)

    expect(records().history).toHaveLength(1)
    const [entry] = records().history
    expect(entry).toMatchObject({
      wpm: result.wpm,
      accuracy: result.accuracy,
      stars: result.stars,
      wordCount: result.wordCount,
    })
    expect(entry.wpm).toBeGreaterThan(0)
    expect(entry.wordCount).toBe(state.text.split(' ').length)
    expect(entry.wordCount).toBeGreaterThanOrEqual(45)
    expect(entry.wordCount).toBeLessThanOrEqual(55)
  })

  it('AC-04 AC-05 a practice game counts but leaves the bests at zero', () => {
    recordMod.recordFinishedGame('hard', finished(100), true)

    const { records: saved, history } = records()
    const zero = { easy: 0, medium: 0, hard: 0 }
    expect(saved).toMatchObject({ bestWpm: zero, bestAccuracy: zero, bestScore: zero })
    expect(saved).toMatchObject({ totalGames: 1, totalWords: 5, dayStreak: 1 })
    expect(history).toHaveLength(1)
    expect(history[0]).toMatchObject({ level: 'hard', wpm: 12, score: 340, practice: true })
  })

  it('AC-04 practice keeps existing bests and a normal game still raises them', () => {
    recordMod.recordFinishedGame('easy', finished(90), false)
    const fast = { ...finished(100), wpm: 80, score: 9000 }

    recordMod.recordFinishedGame('easy', fast, true)
    expect(records().records.bestWpm.easy).toBe(12)
    expect(records().records.bestAccuracy.easy).toBe(90)
    expect(records().records.bestScore.easy).toBe(340)

    recordMod.recordFinishedGame('easy', fast, false)
    expect(records().records.bestWpm.easy).toBe(80)
    expect(records().records.bestAccuracy.easy).toBe(100)
    expect(records().records.bestScore.easy).toBe(9000)
    expect(records().history.map((h) => h.practice ?? false)).toEqual([false, true, false])
  })

  it('AC-03 a perfect practice game unlocks first_game but not perfect', () => {
    const unlocked = recordMod.recordFinishedGame('easy', finished(100), true)

    expect(unlocked).toEqual(['first_game'])
    expect(records().unlockedAchievements).toEqual(['first_game'])
  })

  it('AC-03 a practice game that extends the day streak to 3 unlocks streak_3', () => {
    vi.useFakeTimers({ now: new Date('2026-12-29T05:00:00.000Z'), toFake: ['Date'] })
    const yesterday = getDailyKey(new Date('2026-12-28T05:00:00.000Z'))
    recordsMod.useRecordsStore.setState((s) => ({
      records: { ...s.records, dayStreak: 2, lastPlayDate: yesterday },
    }))

    const unlocked = recordMod.recordFinishedGame('easy', finished(100), true)

    expect(records().records.dayStreak).toBe(3)
    expect(unlocked).toEqual(['first_game', 'streak_3'])
  })

  it('AC-04 updateRecords reports no new best for practice', () => {
    expect(records().updateRecords('easy', 50, 100, 5, 900, true)).toEqual({
      isNewBestWpm: false,
      isNewBestAcc: false,
      isNewBestScore: false,
    })
  })
})

describe('useGameEngine wiring', () => {
  const hook = readFileSync(
    fileURLToPath(new URL('../../hooks/useGameEngine.ts', import.meta.url)),
    'utf8',
  )

  it('AC-06 useGameEngine saves the result through recordFinishedGame only', () => {
    expect(hook).toMatch(
      /recordFinishedGame\(\s*gameState\.level,\s*result,\s*gameState\.practice !== undefined,?\s*\)/,
    )
    expect(hook).not.toMatch(/\b(recordsStore|useRecordsStore|checkAchievements)\b/)
  })
})
