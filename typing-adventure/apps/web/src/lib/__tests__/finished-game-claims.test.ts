import { describe, expect, it } from 'vitest'
import type { GameResult } from '@typing-adventure/game-engine'
import { claimFinishedGame } from '../finished-game-claims'

const finished = (): GameResult => ({
  wpm: 12,
  cps: 1,
  accuracy: 100,
  score: 340,
  stars: 3,
  timeSeconds: 25,
  wordCount: 5,
  maxCombo: 9,
  mistakeMap: {},
})

describe('claimFinishedGame', () => {
  it('AC-03 claims two games with equal numbers separately', () => {
    const first = finished()
    const second = finished()
    expect(first).toEqual(second)

    for (const task of ['record', 'save'] as const) {
      expect(claimFinishedGame(task, first)).toBe(true)
      expect(claimFinishedGame(task, second)).toBe(true)
      expect(claimFinishedGame(task, first)).toBe(false)
      expect(claimFinishedGame(task, second)).toBe(false)
    }
  })

  it('AC-04 recording a game does not block saving it', () => {
    const result = finished()

    expect(claimFinishedGame('record', result)).toBe(true)
    expect(claimFinishedGame('record', result)).toBe(false)
    expect(claimFinishedGame('save', result)).toBe(true)
    expect(claimFinishedGame('save', result)).toBe(false)
  })

  it('AC-04 saving a game does not block recording it', () => {
    const result = finished()

    expect(claimFinishedGame('save', result)).toBe(true)
    expect(claimFinishedGame('save', result)).toBe(false)
    expect(claimFinishedGame('record', result)).toBe(true)
    expect(claimFinishedGame('record', result)).toBe(false)
  })
})
