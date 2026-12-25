import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TYPING_TEST_PASSAGES, emptyDailyGoal } from '@typing-adventure/game-engine'

const TYPING_TEST_KEY = 'typingAdventure_typingTest'

let mem: Map<string, string>
let typingTest: typeof import('../typing-test-store')
let settings: typeof import('../settings-store')
let goals: typeof import('../daily-goal-store')
let records: typeof import('../records-store')
let clear: typeof import('../clear-user-stores')

beforeEach(async () => {
  vi.resetModules()
  mem = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
    clear: () => mem.clear(),
    key: () => null,
    length: 0,
  })
  typingTest = await import('../typing-test-store')
  settings = await import('../settings-store')
  goals = await import('../daily-goal-store')
  records = await import('../records-store')
  clear = await import('../clear-user-stores')
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const storedBests = () => JSON.parse(mem.get(TYPING_TEST_KEY) ?? 'null')?.state.bests

describe('clearUserLocalStores', () => {
  it('AC-02 clears the typing test bests in the store and in localStorage', () => {
    const store = typingTest.useTypingTestStore
    store.getState().start('easy')
    store.getState().setStartTime(1_000)
    for (const ch of TYPING_TEST_PASSAGES.easy.slice(0, 110)) store.getState().keypress(ch)
    store.getState().finish(61_000)
    expect(store.getState().bests.easy).toBeDefined()
    expect(storedBests()).toEqual(store.getState().bests)

    clear.clearUserLocalStores()

    expect(store.getState().bests).toEqual({})
    expect(storedBests()).toEqual({})
  })

  it('AC-03 still clears settings, daily goal and records', () => {
    settings.useSettingsStore.getState().setPlayerName('An')
    goals.useDailyGoalStore.setState({
      progress: { ...emptyDailyGoal(), date: '2026-12-25', activeMs: 60_000, goalStreak: 3 },
    })
    records.useRecordsStore.getState().addHistory({
      date: '2026-12-25T00:00:00.000Z',
      level: 'easy',
      wpm: 20,
      cps: 2,
      accuracy: 95,
      time: 30,
      wordCount: 10,
      score: 100,
      stars: 3,
      maxCombo: 5,
    })
    expect(records.useRecordsStore.getState().history).toHaveLength(1)

    clear.clearUserLocalStores()

    expect(settings.useSettingsStore.getState().playerName).toBe('')
    expect(goals.useDailyGoalStore.getState().progress).toEqual(emptyDailyGoal())
    expect(records.useRecordsStore.getState().history).toEqual([])
  })
})
