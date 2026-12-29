import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { needsBackspace, type ErrorMode } from '@typing-adventure/game-engine'

const { playWrong } = vi.hoisted(() => ({ playWrong: vi.fn() }))

vi.mock('@/hooks/useSpeech', () => ({
  useSpeech: () => ({ speakLetter: vi.fn(), speakWord: vi.fn(), cancel: vi.fn() }),
}))
vi.mock('@/hooks/useSound', () => ({
  useSound: () => ({
    play: vi.fn(),
    playStep: vi.fn(),
    playWrong,
    playComplete: vi.fn(),
    playClick: vi.fn(),
  }),
}))

import { useGameEngine } from '../useGameEngine'
import { useGameStore } from '@/stores/game-store'

const store = () => useGameStore.getState()
const onKeyResult = vi.fn<(char: string, isCorrect: boolean) => void>()

function renderEngine() {
  let engine: ReturnType<typeof useGameEngine> | undefined
  function Probe() {
    engine = useGameEngine(onKeyResult)
    return null
  }
  renderToStaticMarkup(<Probe />)
  if (!engine) throw new Error('useGameEngine did not render')
  return engine
}

function startText(mode: ErrorMode, text: string) {
  store().setErrorMode(mode)
  store().startCustomGame(text, 'easy')
  expect(store().gameState.text).toBe(text)
}

beforeEach(() => {
  onKeyResult.mockReset()
  playWrong.mockReset()
})

describe('useGameEngine key result', () => {
  it.each([
    ['fix1', 1],
    ['fix2', 2],
    ['fix3', 3],
  ] as const)('AC-01 %s reports the next correct key as wrong while blocked', (mode, limit) => {
    startText(mode, 'con meo')
    const { handleKeypress } = renderEngine()
    for (let i = 0; i < limit; i++) handleKeypress('x')
    expect(needsBackspace(store().gameState)).toBe(true)
    onKeyResult.mockClear()
    playWrong.mockClear()

    const { text, currentIndex } = store().gameState
    const next = text[currentIndex]!
    handleKeypress(next)

    expect(onKeyResult.mock.calls).toEqual([[next, false]])
    expect(playWrong).toHaveBeenCalledTimes(1)
    expect(store().gameState.currentIndex).toBe(currentIndex)
  })

  it('AC-03 block reports each key, space included', () => {
    startText('block', 'a be')
    const { handleKeypress } = renderEngine()
    for (const char of ['x', ' ', 'a', 'b', ' ', 'b']) handleKeypress(char)
    expect(onKeyResult.mock.calls).toEqual([
      ['x', false],
      [' ', false],
      ['a', true],
      ['b', false],
      [' ', true],
      ['b', true],
    ])
  })

  it('AC-03 free reports each key, space included', () => {
    startText('free', 'a be co')
    const { handleKeypress } = renderEngine()
    for (const char of ['a', ' ', 'x', 'e', 'c', 'c']) handleKeypress(char)
    expect(onKeyResult.mock.calls).toEqual([
      ['a', true],
      [' ', true],
      ['x', false],
      ['e', true],
      ['c', false],
      ['c', true],
    ])
  })
})
