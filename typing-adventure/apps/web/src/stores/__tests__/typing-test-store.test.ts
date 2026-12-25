import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TYPING_TEST_PASSAGES } from '@typing-adventure/game-engine'

type TestMod = typeof import('../typing-test-store')
type RecordsMod = typeof import('../records-store')
let mod: TestMod
let records: RecordsMod
let mem: Map<string, string>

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
  mod = await import('../typing-test-store')
  records = await import('../records-store')
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const st = () => mod.useTypingTestStore.getState()

const play = (level: 'easy' | 'medium' | 'hard', correct: number, wrong: number, ms: number) => {
  st().start(level)
  st().setStartTime(1_000)
  const text = TYPING_TEST_PASSAGES[level]
  for (let i = 0; i < correct; i++) st().keypress(text[i])
  for (let i = 0; i < wrong; i++) st().keypress('1')
  st().finish(1_000 + ms)
}

describe('typing test store', () => {
  it('TC-06 start loads the fixed passage and clears the previous result', () => {
    st().start('medium')
    expect(st().gameState.text).toBe(TYPING_TEST_PASSAGES.medium)
    expect(st().gameState.level).toBe('medium')
    expect(st().result).toBeNull()
  })

  it('TC-06 finish scores the run with net WPM, accuracy and tier', () => {
    play('easy', 110, 10, 60_000)
    expect(st().gameState.isFinished).toBe(true)
    expect(st().result).toMatchObject({
      level: 'easy',
      netWpm: 20,
      accuracy: 92,
      tier: 'gold',
      date: '1970-01-01',
    })
  })

  it('TC-06 finish records the best per level and never downgrades it', () => {
    play('easy', 110, 10, 60_000)
    expect(st().bests.easy).toEqual({ tier: 'gold', netWpm: 20, accuracy: 92, date: '1970-01-01' })
    play('easy', 60, 0, 60_000)
    expect(st().result).toMatchObject({ netWpm: 12, tier: 'bronze' })
    expect(st().bests.easy).toEqual({ tier: 'gold', netWpm: 20, accuracy: 92, date: '1970-01-01' })
    expect(st().bests.medium).toBeUndefined()
  })

  it('TC-06 a run below the bronze threshold keeps bests empty', () => {
    play('hard', 10, 0, 60_000)
    expect(st().result).toMatchObject({ netWpm: 2, accuracy: 100, tier: null })
    expect(st().bests).toEqual({})
  })

  it('TC-06 only bests are persisted under typingAdventure_typingTest', () => {
    play('easy', 110, 10, 60_000)
    const raw = mem.get('typingAdventure_typingTest')
    expect(raw).toBeTruthy()
    expect(JSON.parse(raw!).state).toEqual({
      bests: { easy: { tier: 'gold', netWpm: 20, accuracy: 92, date: '1970-01-01' } },
    })
  })

  it('TC-06 a test run does not touch play history or records', () => {
    const before = JSON.parse(JSON.stringify(records.useRecordsStore.getState()))
    play('easy', 110, 10, 60_000)
    const after = records.useRecordsStore.getState()
    expect(after.history).toEqual(before.history)
    expect(after.history).toHaveLength(0)
    expect(after.records).toEqual(before.records)
  })

  it('AC-01 clearAll drops the bests, the result and the finished run', () => {
    play('medium', 150, 0, 60_000)
    expect(st().bests.medium).toBeDefined()
    expect(st().result).not.toBeNull()

    st().clearAll()

    expect(st().bests).toEqual({})
    expect(st().result).toBeNull()
    expect(st().gameState).toMatchObject({
      level: 'easy',
      text: TYPING_TEST_PASSAGES.easy,
      currentIndex: 0,
      startTime: null,
      isFinished: false,
    })
  })
})
