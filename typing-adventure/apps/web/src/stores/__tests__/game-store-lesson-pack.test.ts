import { beforeEach, describe, expect, it, vi } from 'vitest'
import { LESSONS, WORDS } from '@typing-adventure/game-engine'

type Mod = typeof import('../game-store')
let mod: Mod

beforeEach(async () => {
  vi.resetModules()
  mod = await import('../game-store')
})

const PACK = ['zebra', 'koala', 'llama']
const ALL = [...WORDS.easy, ...WORDS.medium, ...WORDS.hard]
const store = () => mod.useGameStore.getState()
const words = () => store().gameState.text.split(' ')
const inLesson = (word: string, index: number) =>
  [...word].every((ch) => LESSONS[index].chars.includes(ch))

const expectLessonText = (index: number) => {
  const { gameState } = store()
  expect(gameState.gameMode).toBe('lesson')
  expect(gameState.lessonIndex).toBe(index)
  for (const w of words()) expect(inLesson(w, index), w).toBe(true)
}

describe('game store lesson with a word pack selected', () => {
  it('AC-03 playing again keeps the lesson and its text', () => {
    store().startGame('lesson', 'easy', 5, 1, 60, PACK)
    expectLessonText(1)
    store().startGame('lesson', 'easy', 5, 1, 60, PACK)
    expectLessonText(1)
  })

  it('AC-03 resetGame keeps the lesson and its text', () => {
    store().startGame('lesson', 'easy', 5, 1, 60, PACK)
    store().resetGame('easy', 5)
    expectLessonText(1)
  })

  it.each(['classic', 'timeAttack'] as const)(
    'AC-05 going back to %s uses the word pack again',
    (mode) => {
      store().startGame(mode, 'easy', 3, 0, 60, PACK)
      store().startGame('lesson', 'easy', 3, 1, 60, PACK)
      expectLessonText(1)
      store().startGame(mode, 'easy', 3, 0, 60, PACK)
      expect(store().gameState.gameMode).toBe(mode)
      for (const w of words()) expect(PACK).toContain(w)
    },
  )
})

describe('game store changeLevel', () => {
  it('AC-04 keeps the third lesson', () => {
    store().startGame('lesson', 'easy', 5, 2, 60, PACK)
    store().changeLevel('hard', 5, PACK)
    const { gameState } = store()
    expect(gameState.gameMode).toBe('lesson')
    expect(gameState.level).toBe('hard')
    expect(gameState.lessonIndex).toBe(2)
    expect(words()).toHaveLength(5)
    const hasRealWords = ALL.some((w) => inLesson(w, 2))
    for (const w of words()) {
      expect(inLesson(w, 2) || (!hasRealWords && ALL.includes(w)), w).toBe(true)
      expect(PACK).not.toContain(w)
    }
  })

  it('AC-04 still serves the text of the current lesson', () => {
    const index = LESSONS.findIndex((l) => l.id === 'numbers-mid')
    store().startGame('lesson', 'easy', 5, index, 60, PACK)
    store().changeLevel('medium', 5, PACK)
    expect(store().gameState.level).toBe('medium')
    expectLessonText(index)
  })

  it('AC-04 keeps the timeAttack duration and the word pack', () => {
    store().startGame('timeAttack', 'easy', 2, 0, 120, PACK)
    store().changeLevel('medium', 3, PACK)
    const { gameState, customWords } = store()
    expect(gameState.gameMode).toBe('timeAttack')
    expect(gameState.level).toBe('medium')
    expect(gameState.timeAttackDuration).toBe(120)
    expect(gameState.timeRemaining).toBe(120)
    expect(words()).toHaveLength(9)
    for (const w of words()) expect(PACK).toContain(w)
    expect(customWords).toEqual(PACK)
  })
})
