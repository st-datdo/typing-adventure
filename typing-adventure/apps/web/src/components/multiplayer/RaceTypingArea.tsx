'use client'

import { memo, type ComponentProps, type RefObject } from 'react'
import type { GameState } from '@typing-adventure/game-engine'
import { WordDisplay } from '@/components/game/WordDisplay'
import { Keyboard } from '@/components/game/Keyboard'

interface RaceTypingAreaProps {
  gameState: GameState
  lastKeyFlash: ComponentProps<typeof Keyboard>['lastKeyFlash']
  onKeyClick: (key: string) => void
  inputRef: RefObject<HTMLInputElement | null>
}

export const RaceTypingArea = memo(function RaceTypingArea({
  gameState,
  lastKeyFlash,
  onKeyClick,
  inputRef,
}: RaceTypingAreaProps) {
  return (
    <>
      <WordDisplay gameState={gameState} />

      <input
        ref={inputRef}
        type="text"
        className="hidden-input"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        autoFocus
      />

      <Keyboard gameState={gameState} onKeyClick={onKeyClick} lastKeyFlash={lastKeyFlash} />
    </>
  )
})
