import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

type KeyResult = (char: string, isCorrect: boolean) => void

const { captured, flash } = vi.hoisted(() => ({
  captured: {
    onKeyClick: undefined as ((key: string) => void) | undefined,
    onKeyResult: undefined as unknown,
  },
  flash: vi.fn(),
}))

vi.mock('next-auth/react', () => ({
  useSession: () => ({ data: null, status: 'unauthenticated' }),
  signOut: vi.fn(),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('@/hooks/useSpeech', () => ({
  useSpeech: () => ({ speakLetter: vi.fn(), speakWord: vi.fn(), cancel: vi.fn() }),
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
vi.mock('../Keyboard', () => ({
  Keyboard: ({ onKeyClick }: { onKeyClick: (key: string) => void }) => {
    captured.onKeyClick = onKeyClick
    return null
  },
}))
vi.mock('@/hooks/useGameEngine', async (importActual) => {
  const actual = await importActual<typeof import('@/hooks/useGameEngine')>()
  return {
    useGameEngine: (onKeyResult?: KeyResult) => {
      captured.onKeyResult = onKeyResult
      return actual.useGameEngine((char, isCorrect) => {
        flash(char, isCorrect)
        onKeyResult?.(char, isCorrect)
      })
    },
  }
})

import { GameEngine } from '../GameEngine'
import { useGameStore } from '@/stores/game-store'

const store = () => useGameStore.getState()

function renderKeyClick() {
  renderToStaticMarkup(<GameEngine />)
  if (!captured.onKeyClick) throw new Error('Keyboard did not render')
  return captured.onKeyClick
}

beforeEach(() => {
  captured.onKeyClick = undefined
  captured.onKeyResult = undefined
  flash.mockReset()
  store().setErrorMode('fix2')
  store().startCustomGame('con meo', 'easy')
})

describe('GameEngine on-screen key flash', () => {
  it('AC-02 passes its flash callback to useGameEngine', () => {
    renderKeyClick()
    expect(captured.onKeyResult).toBeTypeOf('function')
  })

  it('AC-02 flashes once as correct for the expected key', () => {
    renderKeyClick()('c')
    expect(flash.mock.calls).toEqual([['c', true]])
  })

  it('AC-02 flashes once as wrong for another key', () => {
    renderKeyClick()('x')
    expect(flash.mock.calls).toEqual([['x', false]])
  })

  it('AC-02 does not flash for Backspace', () => {
    const click = renderKeyClick()
    click('x')
    expect(store().gameState.currentIndex).toBe(1)
    flash.mockClear()
    click('Backspace')
    expect(store().gameState.currentIndex).toBe(0)
    expect(flash).not.toHaveBeenCalled()
  })
})
