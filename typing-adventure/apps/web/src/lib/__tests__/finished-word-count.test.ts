import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type GameMod = typeof import('../../stores/game-store')
type RecordsMod = typeof import('../../stores/records-store')
type RecordMod = typeof import('../record-finished-game')

let gameMod: GameMod
let recordsMod: RecordsMod
let recordMod: RecordMod

const game = () => gameMod.useGameStore.getState()
const saved = () => recordsMod.useRecordsStore.getState()

describe('word count of a finished game', () => {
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
    gameMod = await import('../../stores/game-store')
    recordsMod = await import('../../stores/records-store')
    recordMod = await import('../record-finished-game')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('AC-06 a challenge lost after two words adds two words to the records', () => {
    game().startGame('challenge', 'easy', 5)
    const { text, wordBoundaries } = game().gameState
    expect(wordBoundaries.length).toBeGreaterThan(2)

    for (const char of text.slice(0, wordBoundaries[1].endIndex)) game().handleKeypress(char)
    for (let i = 0; i < 8; i++) game().handleKeypress('#')
    expect(game().result).toBeNull()
    game().handleKeypress('#')

    const { gameState, result } = game()
    expect(gameState.lives).toBe(0)
    expect(gameState.isFinished).toBe(true)
    if (!result) throw new Error('missing result')
    recordMod.recordFinishedGame(gameState.level, result)

    expect(saved().records.totalWords).toBe(2)
    expect(saved().history).toHaveLength(1)
    expect(saved().history[0].wordCount).toBe(2)
  })
})
