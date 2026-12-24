import { describe, expect, it } from 'vitest'
import {
  calculateLiveStats,
  computeWordBoundaries,
  processKeypress,
  type GameState,
} from '@typing-adventure/game-engine'
import { createRaceState, getRaceStats, typeRaceKey } from '../race-session'

const START = 1_000_000
const NOW = START + 30_000

function typeAll(initial: GameState, keys: string) {
  let state = initial
  const results = [...keys].map((char) => {
    const result = typeRaceKey(state, char, NOW)
    if (result) state = result.state
    return result
  })
  return { state, results }
}

describe('race session', () => {
  it('AC-01 matches the engine for a mix of right and wrong keys', () => {
    let raceState = createRaceState('cat dog', 'easy', START)
    let engineState = raceState

    for (const char of 'cxat  dzog') {
      const result = typeRaceKey(raceState, char, NOW)
      const expected = processKeypress(engineState, char)
      expect(result?.state).toEqual(expected.newState)
      expect(result?.isCorrect).toBe(expected.isCorrect)
      raceState = result!.state
      engineState = expected.newState

      const { wpm, accuracy } = calculateLiveStats(engineState, 30)
      expect(getRaceStats(raceState, NOW)).toEqual({ wpm, accuracy, timeSeconds: 30 })
    }

    expect(raceState.totalKeystrokes).toBe(10)
    expect(raceState.correctKeystrokes).toBe(7)
    expect(getRaceStats(raceState, NOW)).toEqual({ wpm: 3, accuracy: 70, timeSeconds: 30 })
  })

  it('AC-01 reports 0 WPM when the race has no start time', () => {
    const { state } = typeAll(createRaceState('cat dog', 'easy', null), 'cat')
    expect(getRaceStats(state, NOW)).toEqual({ wpm: 0, accuracy: 100, timeSeconds: 0 })
  })

  it.each(['cat dog', 'Cat 42, bé Đạt!  Go'])('AC-02 keeps the server text %j as is', (text) => {
    const state = createRaceState(text, 'medium', START)
    expect(state.text).toBe(text)
    expect(state.wordBoundaries).toEqual(computeWordBoundaries(text))
    expect(state.startTime).toBe(START)
    expect(state.level).toBe('medium')
    expect(state.currentIndex).toBe(0)
  })

  it('AC-02 can type a text with uppercase, digits and accents to the end', () => {
    const text = 'Cat 42 bé'
    const { state } = typeAll(createRaceState(text, 'easy', START), text)
    expect(state.isFinished).toBe(true)
    expect(state.correctKeystrokes).toBe(text.length)
  })

  it('AC-03 does not advance on a wrong key', () => {
    const { state: before } = typeAll(createRaceState('cat dog', 'easy', START), 'cat')
    const result = typeRaceKey(before, 'x', NOW)

    expect(result?.isCorrect).toBe(false)
    expect(result?.finish).toBeNull()
    expect(result?.state).toMatchObject({
      currentIndex: 3,
      combo: 0,
      totalKeystrokes: 4,
      maxCombo: 3,
    })
  })

  it('AC-04 finishes exactly once and ignores later keys', () => {
    const { state, results } = typeAll(createRaceState('cat dog', 'easy', START), 'cat dogdog x')

    expect(results.filter((r) => r?.finish)).toHaveLength(1)
    expect(results[6]?.finish).toEqual({ wpm: 3, accuracy: 100, timeSeconds: 30 })
    expect(results.slice(7)).toEqual([null, null, null, null, null])
    expect(state.totalKeystrokes).toBe(7)
  })

  it('AC-05 reports each completed word once', () => {
    const { results } = typeAll(createRaceState('cat dog', 'easy', START), 'cat dog')
    const words = results.map((r) => r?.completedWord ?? null)
    expect(words).toEqual([null, null, 'cat', null, null, null, 'dog'])
  })
})
