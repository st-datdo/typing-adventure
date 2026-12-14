import { describe, it, expect } from 'vitest'
import {
  METEOR_LIVES,
  METEOR_WAVES,
  calculateCharScore,
  createMeteorGame,
  meteorMaxLength,
  meteorSpeed,
  meteorStars,
  meteorWaveSize,
  tickMeteors,
  typeMeteor,
} from '../index'
import type { MeteorGameState } from '../index'

const fixed = (v: number) => () => v

function seeded(seed: number): () => number {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

function withMeteors(
  state: MeteorGameState,
  list: { word: string; y: number; typed?: number }[],
  lockedId: number | null = null,
): MeteorGameState {
  return {
    ...state,
    meteors: list.map((m, i) => ({
      id: i + 1,
      word: m.word,
      typed: m.typed ?? 0,
      x: 0.5,
      y: m.y,
      speed: 0.1,
    })),
    nextId: list.length + 1,
    spawnInMs: 10_000,
    lockedId,
  }
}

const field = () =>
  withMeteors(createMeteorGame(), [
    { word: 'cat', y: 0.2 },
    { word: 'cup', y: 0.6 },
    { word: 'dog', y: 0.9 },
  ])

describe('typeMeteor lock', () => {
  it('MT-01 locks the lowest meteor whose word starts with the typed letter', () => {
    const { state, result, meteor } = typeMeteor(field(), 'c')
    expect(result).toBe('lock')
    expect(meteor?.id).toBe(2)
    expect(state.lockedId).toBe(2)
    expect(state.meteors.find((m) => m.id === 2)?.typed).toBe(1)
    expect(state.meteors.find((m) => m.id === 1)?.typed).toBe(0)
    expect(state.meteors.find((m) => m.id === 3)?.typed).toBe(0)
  })

  it('MT-01 accepts upper case letters', () => {
    const { state, result } = typeMeteor(field(), 'D')
    expect(result).toBe('lock')
    expect(state.lockedId).toBe(3)
  })

  it('MT-01 each correct letter adds calculateCharScore(combo) and bumps combo', () => {
    const first = typeMeteor(field(), 'c')
    expect(first.state.combo).toBe(1)
    expect(first.state.score).toBe(calculateCharScore(0))
    const second = typeMeteor(first.state, 'u')
    expect(second.result).toBe('hit')
    expect(second.state.meteors.find((m) => m.id === 2)?.typed).toBe(2)
    expect(second.state.combo).toBe(2)
    expect(second.state.maxCombo).toBe(2)
    expect(second.state.score).toBe(calculateCharScore(0) + calculateCharScore(1))
  })
})

describe('typeMeteor miss', () => {
  const locked = () => ({ ...typeMeteor(typeMeteor(field(), 'c').state, 'u').state })

  it('MT-02 a wrong letter keeps the lock and progress, counts a miss and resets combo', () => {
    const before = locked()
    const { state, result } = typeMeteor(before, 'x')
    expect(result).toBe('miss')
    expect(state.lockedId).toBe(2)
    expect(state.meteors.find((m) => m.id === 2)?.typed).toBe(2)
    expect(state.misses).toBe(before.misses + 1)
    expect(state.combo).toBe(0)
    expect(state.score).toBe(before.score)
  })

  it('MT-02 the first letter of another meteor does not switch the lock', () => {
    const { state, result } = typeMeteor(locked(), 'd')
    expect(result).toBe('miss')
    expect(state.lockedId).toBe(2)
    expect(state.meteors.find((m) => m.id === 3)?.typed).toBe(0)
  })

  it('MT-02 a letter no word starts with counts a miss when nothing is locked', () => {
    const before = { ...field(), combo: 4 }
    const { state, result, meteor } = typeMeteor(before, 'z')
    expect(result).toBe('miss')
    expect(meteor).toBeNull()
    expect(state.lockedId).toBeNull()
    expect(state.misses).toBe(1)
    expect(state.combo).toBe(0)
  })
})

describe('typeMeteor destroy', () => {
  it('MT-03 the last letter destroys the locked meteor and frees the lock', () => {
    const start = withMeteors(
      createMeteorGame(),
      [
        { word: 'cat', y: 0.4, typed: 2 },
        { word: 'dog', y: 0.3 },
      ],
      1,
    )
    const { state, result, meteor } = typeMeteor(start, 't')
    expect(result).toBe('destroy')
    expect(meteor?.word).toBe('cat')
    expect(state.meteors.map((m) => m.id)).toEqual([2])
    expect(state.lockedId).toBeNull()
    expect(state.destroyed).toBe(start.destroyed + 1)
  })

  it('MT-03 after a destroy the next letter locks a new target', () => {
    const start = withMeteors(
      createMeteorGame(),
      [
        { word: 'cat', y: 0.4, typed: 2 },
        { word: 'dog', y: 0.3 },
      ],
      1,
    )
    const after = typeMeteor(typeMeteor(start, 't').state, 'd')
    expect(after.result).toBe('lock')
    expect(after.state.lockedId).toBe(2)
  })
})

describe('tickMeteors ground', () => {
  it('MT-04 a new game starts with METEOR_LIVES lives on wave 1', () => {
    const s = createMeteorGame()
    expect(s.lives).toBe(METEOR_LIVES)
    expect(s.wave).toBe(1)
    expect(s.lockedId).toBeNull()
    expect(s.finished).toBe(false)
  })

  it('MT-04 a meteor that reaches the ground is removed and costs a life', () => {
    const start = withMeteors(createMeteorGame(), [
      { word: 'cat', y: 0.99 },
      { word: 'dog', y: 0.1 },
    ])
    const s = tickMeteors(start, 1000, fixed(0))
    expect(s.meteors.map((m) => m.word)).toEqual(['dog'])
    expect(s.lives).toBe(METEOR_LIVES - 1)
    expect(s.finished).toBe(false)
  })

  it('MT-04 the lock is cleared when the locked meteor hits the ground', () => {
    const start = withMeteors(
      createMeteorGame(),
      [
        { word: 'cat', y: 0.99, typed: 1 },
        { word: 'dog', y: 0.1 },
      ],
      1,
    )
    const s = tickMeteors(start, 1000, fixed(0))
    expect(s.lockedId).toBeNull()
  })

  it('MT-04 losing the last life ends the game as a loss', () => {
    const start = { ...withMeteors(createMeteorGame(), [{ word: 'cat', y: 0.99 }]), lives: 1 }
    const s = tickMeteors(start, 1000, fixed(0))
    expect(s.lives).toBe(0)
    expect(s.finished).toBe(true)
    expect(s.won).toBe(false)
    expect(tickMeteors(s, 1000, fixed(0))).toBe(s)
    expect(typeMeteor(s, 'c').state).toBe(s)
  })
})

describe('waves', () => {
  it('MT-05 later waves are faster and bigger', () => {
    expect(METEOR_WAVES).toBe(5)
    for (let w = 1; w < METEOR_WAVES; w++) {
      expect(meteorSpeed(w + 1)).toBeGreaterThan(meteorSpeed(w))
      expect(meteorWaveSize(w + 1)).toBeGreaterThan(meteorWaveSize(w))
    }
  })

  it('MT-05 a spawned meteor falls at the speed of its wave', () => {
    const start: MeteorGameState = {
      ...createMeteorGame(),
      wave: 3,
      spawnedInWave: 0,
      spawnInMs: 0,
    }
    const s = tickMeteors(start, 16, fixed(0))
    expect(s.meteors).toHaveLength(1)
    expect(s.meteors[0].speed).toBeCloseTo(meteorSpeed(3))
    expect(s.spawnedInWave).toBe(1)
  })

  it('MT-05 no more meteors spawn once the wave is fully spawned', () => {
    const start: MeteorGameState = {
      ...withMeteors(createMeteorGame(), [{ word: 'dog', y: 0.1 }]),
      spawnedInWave: meteorWaveSize(1),
      spawnInMs: 0,
    }
    const s = tickMeteors(start, 16, fixed(0))
    expect(s.meteors).toHaveLength(1)
    expect(s.wave).toBe(1)
  })

  it('MT-05 a cleared wave moves on to the next wave', () => {
    const start: MeteorGameState = {
      ...createMeteorGame(),
      spawnedInWave: meteorWaveSize(1),
      meteors: [],
      spawnInMs: 0,
    }
    const s = tickMeteors(start, 16, fixed(0))
    expect(s.wave).toBe(2)
    expect(s.finished).toBe(false)
  })

  it('MT-05 clearing the last wave by ticking wins the game', () => {
    const start: MeteorGameState = {
      ...createMeteorGame(),
      wave: METEOR_WAVES,
      spawnedInWave: meteorWaveSize(METEOR_WAVES),
      meteors: [],
    }
    const s = tickMeteors(start, 16, fixed(0))
    expect(s.finished).toBe(true)
    expect(s.won).toBe(true)
  })

  it('MT-05 destroying the last meteor of the last wave wins the game', () => {
    const start: MeteorGameState = {
      ...withMeteors(createMeteorGame(), [{ word: 'cat', y: 0.5, typed: 2 }], 1),
      wave: METEOR_WAVES,
      spawnedInWave: meteorWaveSize(METEOR_WAVES),
    }
    const { state } = typeMeteor(start, 't')
    expect(state.finished).toBe(true)
    expect(state.won).toBe(true)
  })

  it('MT-05 stars: 3 for a win with all lives, 2 for a win with lives lost, 1 for a loss', () => {
    const base = createMeteorGame()
    expect(meteorStars({ ...base, finished: true, won: true, lives: METEOR_LIVES })).toBe(3)
    expect(meteorStars({ ...base, finished: true, won: true, lives: 1 })).toBe(2)
    expect(meteorStars({ ...base, finished: true, won: false, lives: 0 })).toBe(1)
  })
})

describe('word pool', () => {
  function spawnedWords(letters: string[], wave: number, n: number, rng: () => number): string[] {
    let s: MeteorGameState = { ...createMeteorGame(letters), wave }
    const words: string[] = []
    for (let i = 0; i < n; i++) {
      const ready = { ...s, meteors: [], spawnedInWave: 0, spawnInMs: 0, lockedId: null }
      s = tickMeteors(ready, 16, rng)
      expect(s.meteors).toHaveLength(1)
      words.push(s.meteors[0].word)
    }
    return words
  }

  it('MT-06 home row words use only home row letters and respect the wave length cap', () => {
    const home = 'asdfghjkl'.split('')
    const rng = seeded(7)
    expect(METEOR_WAVES).toBe(5)
    for (let w = 1; w <= METEOR_WAVES; w++) {
      for (const word of spawnedWords(home, w, 30, rng)) {
        expect(word).toMatch(/^[asdfghjkl]+$/)
        expect(word.length).toBeGreaterThan(0)
        expect(word.length).toBeLessThanOrEqual(meteorMaxLength(w))
      }
    }
  })

  it('MT-06 words from the full alphabet stay within the wave length cap', () => {
    const rng = seeded(42)
    expect(METEOR_WAVES).toBe(5)
    for (let w = 1; w <= METEOR_WAVES; w++) {
      for (const word of spawnedWords('abcdefghijklmnopqrstuvwxyz'.split(''), w, 30, rng)) {
        expect(word).toMatch(/^[a-z]+$/)
        expect(word.length).toBeLessThanOrEqual(meteorMaxLength(w))
      }
    }
  })

  it('MT-06 the last wave allows longer words than the first', () => {
    expect(meteorMaxLength(METEOR_WAVES)).toBeGreaterThan(meteorMaxLength(1))
  })
})
