import { describe, expect, it } from 'vitest'
import { applyPlayerFinished, applyProgressUpdate } from '../player-updates'
import type { RoomPlayerDTO } from '../types'

function player(userId: string, currentIndex: number): RoomPlayerDTO {
  return {
    userId,
    name: userId,
    avatar: '🧒',
    ready: true,
    currentIndex,
    wpm: 10,
    accuracy: 90,
    finished: false,
    disconnected: false,
    isHost: false,
  }
}

describe('applyPlayerFinished', () => {
  it('AC-05 fills the finisher progress and leaves the others alone', () => {
    const players = [player('a', 42), player('b', 20)]

    const next = applyPlayerFinished(players, { userId: 'a', wpm: 35, accuracy: 97 }, 50)

    expect(next[0]).toEqual({ ...player('a', 50), wpm: 35, accuracy: 97, finished: true })
    expect(next[1]).toBe(players[1])
    expect(players[0]).toEqual(player('a', 42))
  })

  it('AC-05 changes nobody when the user is not in the room', () => {
    const players = [player('a', 42)]
    expect(applyPlayerFinished(players, { userId: 'x', wpm: 1, accuracy: 1 }, 50)).toEqual(players)
  })
})

describe('applyProgressUpdate', () => {
  const same = { userId: 'a', currentIndex: 42, wpm: 10, accuracy: 90 }

  it('AC-02 returns the same array when the numbers are unchanged', () => {
    const players = [player('a', 42), player('b', 20)]
    expect(applyProgressUpdate(players, same)).toBe(players)
  })

  it('AC-02 returns the same array when the user is not in the room', () => {
    const players = [player('a', 42), player('b', 20)]
    expect(applyProgressUpdate(players, { ...same, userId: 'x', wpm: 99 })).toBe(players)
  })

  it.each([{ currentIndex: 43 }, { wpm: 11 }, { accuracy: 91 }])(
    'AC-03 updates only that player when %o changes',
    (change) => {
      const players = [player('a', 42), player('b', 20)]
      const [a, b] = players

      const next = applyProgressUpdate(players, { ...same, ...change })

      expect(next).not.toBe(players)
      expect(next).toEqual([{ ...player('a', 42), ...change }, player('b', 20)])
      expect(next[1]).toBe(b)
      expect(players).toEqual([player('a', 42), player('b', 20)])
      expect(players[0]).toBe(a)
    },
  )
})
