import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createCampaignState, emptyDailyGoal } from '@typing-adventure/game-engine'
import type { GameState } from '@typing-adventure/game-engine'

const TODAY = '2026-12-25'
const YESTERDAY = '2026-12-24'
const T0 = 1_000_000
const GOAL_MINUTES = 5
const GOAL_MS = GOAL_MINUTES * 60_000

let pressAdventureKey: typeof import('../adventure-press').pressAdventureKey
let useDailyGoalStore: typeof import('@/stores/daily-goal-store').useDailyGoalStore

function newGame(): GameState {
  return createCampaignState('beach-1', 3, () => 0.5)
}

function press(state: GameState, char: string, at: number) {
  const pressed = pressAdventureKey(state, char, T0 + at, TODAY, GOAL_MINUTES)
  if (!pressed) throw new Error('key was ignored')
  return pressed
}

function progress() {
  return useDailyGoalStore.getState().progress
}

beforeEach(async () => {
  vi.useFakeTimers()
  const mem = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
    clear: () => mem.clear(),
    key: () => null,
    length: 0,
  })
  vi.resetModules()
  useDailyGoalStore = (await import('@/stores/daily-goal-store')).useDailyGoalStore
  pressAdventureKey = (await import('../adventure-press')).pressAdventureKey
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('pressAdventureKey', () => {
  it('AC-01 adds the gap between keys up to 10 seconds, for right and wrong keys', () => {
    const state = newGame()

    const first = press(state, state.text[0], 0)
    expect(first.isCorrect).toBe(true)
    expect(first.next.startTime).toBe(T0)
    expect(progress().activeMs).toBe(0)

    const wrong = press(first.next, '#', 5_000)
    expect(wrong.isCorrect).toBe(false)
    expect(wrong.next.startTime).toBe(T0)
    expect(progress().activeMs).toBe(5_000)

    const second = press(wrong.next, wrong.next.text[wrong.next.currentIndex], 15_000)
    expect(second.isCorrect).toBe(true)
    expect(progress().activeMs).toBe(15_000)

    press(second.next, second.next.text[second.next.currentIndex], 25_001)
    expect(progress().activeMs).toBe(15_000)
    expect(progress().lastKeyAt).toBe(T0 + 25_001)
  })

  it('AC-02 the key that reaches the goal reports it exactly once', () => {
    useDailyGoalStore.setState({
      progress: {
        ...emptyDailyGoal(),
        date: TODAY,
        activeMs: GOAL_MS - 1_000,
        lastKeyAt: T0,
        goalStreak: 2,
        lastGoalDate: YESTERDAY,
      },
    })
    const state = newGame()

    const before = press(state, state.text[0], 999)
    expect(before.goalReached).toBe(false)
    expect(progress()).toMatchObject({ goalStreak: 2, lastGoalDate: YESTERDAY })

    const reached = press(before.next, state.text[1], 1_000)
    expect(reached.goalReached).toBe(true)
    expect(progress()).toMatchObject({ activeMs: GOAL_MS, goalStreak: 3, lastGoalDate: TODAY })

    const after = press(reached.next, state.text[2], 2_000)
    expect(after.goalReached).toBe(false)
    expect(progress()).toMatchObject({ goalStreak: 3, lastGoalDate: TODAY })
  })

  it('AC-03 counts the finishing key and ignores keys after it', () => {
    let state = newGame()
    const { text } = state
    const last = text.length - 1

    for (let i = 0; i < last; i++) {
      const pressed = press(state, text[i], i * 100)
      expect(pressed.result).toBeNull()
      state = pressed.next
    }

    const finished = press(state, text[last], last * 100)
    expect(finished.next.isFinished).toBe(true)
    expect(finished.result?.stars).toBeGreaterThanOrEqual(1)
    expect(finished.result?.accuracy).toBe(100)
    expect(progress().activeMs).toBe(last * 100)

    const before = progress()
    const ignored = pressAdventureKey(
      finished.next,
      text[0],
      T0 + last * 100 + 500,
      TODAY,
      GOAL_MINUTES,
    )
    expect(ignored).toBeNull()
    expect(progress()).toBe(before)
  })
})
