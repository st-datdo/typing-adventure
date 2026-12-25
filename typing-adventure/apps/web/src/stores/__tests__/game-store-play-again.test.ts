import { beforeEach, describe, expect, it, vi } from 'vitest'

type Mod = typeof import('../game-store')
let mod: Mod

beforeEach(async () => {
  vi.resetModules()
  mod = await import('../game-store')
})

const PACK = ['zebra', 'koala', 'llama', 'panda', 'tiger', 'otter']
const WEAK = ['7', ';', 'q']
const store = () => mod.useGameStore.getState()
const words = () => store().gameState.text.split(' ')

const typeAll = () => {
  store().setStartTime(Date.now())
  for (const char of store().gameState.text) store().handleKeypress(char)
  expect(store().gameState.isFinished).toBe(true)
}

const startCustom = () => store().startCustomGame('con meo', 'easy')
const startWeak = () => store().startWeakPractice(WEAK, 'easy', 10)
const startNormal = () => store().startGame('classic', 'easy', 3, 0, 60, PACK)

describe('game store play again', () => {
  it('AC-01 replays the same custom text every time', () => {
    startCustom()
    const { text } = store().gameState
    expect(text).toBe('con meo')
    for (let i = 0; i < 2; i++) {
      typeAll()
      store().resetGame('easy', 10)
      expect(store().gameState.text).toBe(text)
      expect(store().gameState.currentIndex).toBe(0)
      expect(store().gameState.startTime).toBeNull()
    }
  })

  it('AC-01 replays the custom text when restarted halfway', () => {
    startCustom()
    store().setStartTime(Date.now())
    store().handleKeypress('c')
    store().resetGame('easy', 10)
    store().resetGame('easy', 10)
    expect(store().gameState.text).toBe('con meo')
    expect(store().gameState.currentIndex).toBe(0)
    expect(store().gameState.startTime).toBeNull()
  })

  it('AC-02 practices every weak key again after a perfect game', () => {
    startWeak()
    for (let i = 0; i < 2; i++) {
      typeAll()
      expect(store().result?.accuracy).toBe(100)
      store().resetGame('easy', 10)
      for (const key of WEAK) expect(store().gameState.text).toContain(key)
      expect(words()).toHaveLength(10)
      expect(store().gameState.currentIndex).toBe(0)
      expect(store().gameState.startTime).toBeNull()
    }
  })

  it('AC-02 remembers the weak keys even if the caller changes its array', () => {
    const keys = [...WEAK]
    store().startWeakPractice(keys, 'easy', 10)
    keys.length = 0
    store().resetGame('easy', 10)
    for (const key of WEAK) expect(store().gameState.text).toContain(key)
  })

  it('AC-03 keeps the lesson', () => {
    store().startGame('lesson', 'easy', 5, 2)
    store().resetGame('medium', 7)
    const { gameState } = store()
    expect(gameState.gameMode).toBe('lesson')
    expect(gameState.lessonIndex).toBe(2)
    expect(gameState.level).toBe('medium')
    expect(words()).toHaveLength(7)
  })

  it('AC-03 keeps the timeAttack duration and does not grow the text', () => {
    store().startGame('timeAttack', 'easy', 4, 0, 120)
    const count = words().length
    store().resetGame('hard', 4)
    store().resetGame('hard', 4)
    const { gameState } = store()
    expect(gameState.gameMode).toBe('timeAttack')
    expect(gameState.timeAttackDuration).toBe(120)
    expect(gameState.level).toBe('hard')
    expect(words()).toHaveLength(count)
  })

  it('AC-03 keeps the word pack', () => {
    startNormal()
    store().resetGame('medium', 6)
    const { gameState } = store()
    expect(gameState.gameMode).toBe('classic')
    expect(gameState.level).toBe('medium')
    expect(words()).toHaveLength(6)
    for (const w of words()) expect(PACK).toContain(w)
  })

  it.each([
    ['custom', startCustom],
    ['weak', startWeak],
  ] as const)('AC-04 forgets the %s source once a normal game starts', (kind, start) => {
    start()
    expect(store().source.kind).toBe(kind)
    startNormal()
    store().resetGame('easy', 5)
    expect(store().source.kind).toBe('normal')
    expect(words()).toHaveLength(5)
    for (const w of words()) expect(PACK).toContain(w)
  })

  it.each([
    ['custom', startCustom],
    ['weak', startWeak],
  ] as const)('AC-04 forgets the %s source when the level changes', (_kind, start) => {
    start()
    store().changeLevel('medium', 5, PACK)
    store().resetGame('medium', 5)
    expect(store().source.kind).toBe('normal')
    for (const w of words()) expect(PACK).toContain(w)
  })

  it.each([
    ['normal', startNormal],
    ['custom', startCustom],
    ['weak', startWeak],
  ] as const)('AC-05 opens a clean %s game with the chosen errorMode', (kind, start) => {
    start()
    typeAll()
    expect(store().showCelebration).toBe(true)
    store().setErrorMode('fix2')
    store().resetGame('easy', 10)
    const { gameState, result, showCelebration, isPlaying, source } = store()
    expect(source.kind).toBe(kind)
    expect(gameState.errorMode).toBe('fix2')
    expect(result).toBeNull()
    expect(showCelebration).toBe(false)
    expect(isPlaying).toBe(false)
  })
})
