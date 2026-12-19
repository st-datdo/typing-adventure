'use client'

import { useState } from 'react'
import { t, tReplace, type TranslationKey } from '@typing-adventure/i18n'
import type { Lang } from '@typing-adventure/game-engine'
import { PIN_ANIMALS, PIN_LENGTH } from '@/lib/child-profile'

const ANIMAL_KEYS = [
  'pinAnimal0',
  'pinAnimal1',
  'pinAnimal2',
  'pinAnimal3',
  'pinAnimal4',
  'pinAnimal5',
  'pinAnimal6',
  'pinAnimal7',
  'pinAnimal8',
] as const satisfies readonly TranslationKey[]

export interface PinPadState {
  value: string
  completed: string | null
}

export type PinPadAction = { type: 'press'; index: number } | { type: 'back' }

export function pinPadReducer(state: PinPadState, action: PinPadAction): PinPadState {
  if (action.type === 'back') return { value: state.value.slice(0, -1), completed: null }
  const { index } = action
  const validIndex = Number.isInteger(index) && index >= 0 && index < PIN_ANIMALS.length
  if (!validIndex || state.value.length >= PIN_LENGTH) {
    return { value: state.value, completed: null }
  }
  const value = state.value + String(index)
  return { value, completed: value.length === PIN_LENGTH ? value : null }
}

function initialState(defaultValue: string | undefined): PinPadState {
  let state: PinPadState = { value: '', completed: null }
  for (const ch of defaultValue ?? '') {
    state = pinPadReducer(state, { type: 'press', index: Number(ch) })
  }
  return { value: state.value, completed: null }
}

interface PicturePinPadProps {
  lang: Lang
  onComplete: (pin: string) => void
  defaultValue?: string
  disabled?: boolean
}

export function PicturePinPad({ lang, onComplete, defaultValue, disabled }: PicturePinPadProps) {
  const [state, setState] = useState<PinPadState>(() => initialState(defaultValue))
  const filled = state.value.length

  const apply = (action: PinPadAction) => {
    const next = pinPadReducer(state, action)
    setState(next)
    if (next.completed) onComplete(next.completed)
  }

  return (
    <div className="pin-pad">
      <div className="pin-dots" role="status" aria-label={tReplace(lang, 'pinProgress', filled)}>
        {Array.from({ length: PIN_LENGTH }, (_, i) => {
          const pick = state.value[i]
          return (
            <span key={i} className="pin-dot" data-filled={i < filled ? 'true' : 'false'}>
              {pick !== undefined ? PIN_ANIMALS[Number(pick)] : ''}
            </span>
          )
        })}
      </div>
      <div className="pin-grid">
        {PIN_ANIMALS.map((animal, i) => (
          <button
            key={animal}
            type="button"
            className="pin-key"
            aria-label={t(lang, ANIMAL_KEYS[i])}
            disabled={disabled || filled >= PIN_LENGTH}
            onClick={() => apply({ type: 'press', index: i })}
          >
            <span aria-hidden>{animal}</span>
          </button>
        ))}
      </div>
      <button
        type="button"
        className="ui-btn pin-back"
        aria-label={t(lang, 'pinBack')}
        disabled={disabled || filled === 0}
        onClick={() => apply({ type: 'back' })}
      >
        ⌫
      </button>
    </div>
  )
}
