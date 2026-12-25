import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { cancel } = vi.hoisted(() => ({ cancel: vi.fn() }))

vi.mock('@/hooks/useSpeech', () => ({
  useSpeech: () => ({ speakLetter: vi.fn(), speakWord: vi.fn(), cancel }),
}))
vi.mock('@/hooks/useSound', () => ({
  useSound: () => ({
    play: vi.fn(),
    playStep: vi.fn(),
    playWrong: vi.fn(),
    playComplete: vi.fn(),
    playClick: vi.fn(),
  }),
}))

import { useGameEngine } from '../useGameEngine'
import { useGameStore } from '@/stores/game-store'
import { useSettingsStore } from '@/stores/settings-store'

const PACK = ['zebra', 'koala', 'llama', 'panda', 'tiger', 'otter']
const store = () => useGameStore.getState()
const words = () => store().gameState.text.split(' ')

function renderEngine() {
  let engine: ReturnType<typeof useGameEngine> | undefined
  function Probe() {
    engine = useGameEngine()
    return null
  }
  renderToStaticMarkup(<Probe />)
  if (!engine) throw new Error('useGameEngine did not render')
  return engine
}

const typeFirstKey = () => {
  store().setStartTime(Date.now())
  store().handleKeypress(store().gameState.text[0]!)
  expect(store().gameState.currentIndex).toBe(1)
}

beforeEach(() => {
  cancel.mockReset()
  useSettingsStore.setState({ level: 'easy', wordCount: 10 })
  store().startGame('classic', 'easy', 10)
})

describe('useGameEngine play again', () => {
  it('AC-01 cancels speech once, before the new game opens', () => {
    const { playAgain } = renderEngine()
    typeFirstKey()
    const events: string[] = []
    cancel.mockImplementation(() => events.push('cancel'))
    const unsubscribe = useGameStore.subscribe((state, prev) => {
      if (state.gameState !== prev.gameState) events.push('gameState')
    })
    playAgain()
    unsubscribe()
    expect(events).toEqual(['cancel', 'gameState'])
    expect(cancel).toHaveBeenCalledTimes(1)
    expect(store().gameState.currentIndex).toBe(0)
    expect(store().gameState.startTime).toBeNull()
  })

  it('AC-04 keeps the lesson', () => {
    const { playAgain } = renderEngine()
    useSettingsStore.setState({ level: 'medium', wordCount: 5 })
    store().startGame('lesson', 'medium', 5, 2)
    typeFirstKey()
    playAgain()
    const { gameState } = store()
    expect(gameState.gameMode).toBe('lesson')
    expect(gameState.level).toBe('medium')
    expect(gameState.lessonIndex).toBe(2)
    expect(gameState.currentIndex).toBe(0)
  })

  it('AC-04 keeps the timeAttack duration', () => {
    const { playAgain } = renderEngine()
    store().startGame('timeAttack', 'easy', 10, 0, 120)
    typeFirstKey()
    playAgain()
    const { gameState } = store()
    expect(gameState.gameMode).toBe('timeAttack')
    expect(gameState.level).toBe('easy')
    expect(gameState.timeAttackDuration).toBe(120)
    expect(gameState.currentIndex).toBe(0)
  })

  it('AC-04 keeps the word pack, level and word count', () => {
    const { playAgain } = renderEngine()
    useSettingsStore.setState({ level: 'hard', wordCount: 6 })
    store().startGame('classic', 'hard', 6, 0, 60, PACK)
    typeFirstKey()
    playAgain()
    const { gameState } = store()
    expect(gameState.gameMode).toBe('classic')
    expect(gameState.level).toBe('hard')
    expect(gameState.currentIndex).toBe(0)
    expect(words()).toHaveLength(6)
    for (const w of words()) expect(PACK).toContain(w)
  })

  it('AC-04 keeps the custom text', () => {
    const { playAgain } = renderEngine()
    store().startCustomGame('con meo', 'easy')
    typeFirstKey()
    playAgain()
    expect(store().gameState.text).toBe('con meo')
    expect(store().gameState.currentIndex).toBe(0)
  })

  it('AC-06 returns only what GameEngine uses', () => {
    expect(Object.keys(renderEngine()).sort()).toEqual([
      'gameState',
      'handleBackspace',
      'handleKeypress',
      'hiddenInputRef',
      'playAgain',
      'result',
      'showCelebration',
    ])
  })
})
