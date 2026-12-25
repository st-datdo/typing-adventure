import { describe, expect, it } from 'vitest'
import {
  createInitialState,
  createStateFromCustomText,
  type GameMode,
  type GameResult,
} from '@typing-adventure/game-engine'
import { buildSessionPayload } from '../session-payload'

const result: GameResult = {
  wpm: 42,
  cps: 3.5,
  accuracy: 96,
  score: 1234,
  stars: 2,
  timeSeconds: 17.5,
  wordCount: 12,
  maxCombo: 21,
  mistakeMap: { a: 2, k: 1 },
}

const stateOf = (mode: GameMode, lessonIndex: number) => ({
  ...createInitialState(mode, 'medium', 5),
  lessonIndex,
})

describe('buildSessionPayload', () => {
  it('AC-02 keeps lessonIndex 0 for the first lesson after serialising', () => {
    const payload = buildSessionPayload(stateOf('lesson', 0), result)
    expect(JSON.parse(JSON.stringify(payload)).lessonIndex).toBe(0)
  })

  it.each(['classic', 'timeAttack', 'challenge'] as const)(
    'AC-03 leaves lessonIndex out of a %s game',
    (mode) => {
      const payload = buildSessionPayload(stateOf(mode, 3), result)
      expect(payload.gameMode).toBe(mode)
      expect('lessonIndex' in payload).toBe(false)
    },
  )

  it('AC-04 sends every field of a classic game', () => {
    expect(buildSessionPayload(stateOf('classic', 3), result)).toStrictEqual({
      gameMode: 'classic',
      level: 'medium',
      ...result,
    })
  })

  it('AC-04 sends every field of a lesson game', () => {
    expect(buildSessionPayload(stateOf('lesson', 3), result)).toStrictEqual({
      gameMode: 'lesson',
      level: 'medium',
      lessonIndex: 3,
      ...result,
    })
  })

  it('AC-04 keeps the practice modes', () => {
    const custom = createStateFromCustomText('cat dog', 'easy')
    expect(buildSessionPayload(custom, result).gameMode).toBe('custom')
    expect(buildSessionPayload({ ...custom, practice: 'weak' }, result).gameMode).toBe(
      'weakPractice',
    )
  })
})
