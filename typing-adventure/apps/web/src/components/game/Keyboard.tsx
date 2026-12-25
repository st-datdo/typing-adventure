'use client'

import { memo, useCallback, useState, useEffect, useRef } from 'react'
import {
  KEYBOARD_ROWS,
  NUMPAD_ROWS,
  getKeyGuide,
  getLessonKeypad,
  needsBackspace,
} from '@typing-adventure/game-engine'
import type { GameState, Keypad } from '@typing-adventure/game-engine'
import { t } from '@typing-adventure/i18n'
import { useSettingsStore } from '@/stores/settings-store'
import {
  addKey,
  clearFlash,
  keyClassName,
  removeKey,
  setFlash,
  type FlashMap,
} from '@/lib/keyboard-visual'

interface KeyFlash {
  key: string
  correct: boolean
  id: number
}

interface KeyboardProps {
  gameState: GameState
  onKeyClick: (key: string) => void
  lastKeyFlash?: KeyFlash | null
}

interface KeyCapProps {
  className: string
  dataKey: string
  display: string
  keyValue: string
  onPress: (key: string) => void
}

const KeyCap = memo(function KeyCap({
  className,
  dataKey,
  display,
  keyValue,
  onPress,
}: KeyCapProps) {
  return (
    <div className={className} data-key={dataKey} onPointerDown={() => onPress(keyValue)}>
      {display}
    </div>
  )
})

export function Keyboard({ gameState, onKeyClick, lastKeyFlash }: KeyboardProps) {
  const keyboardCase = useSettingsStore((s) => s.keyboardCase)
  const fingerGuide = useSettingsStore((s) => s.fingerGuide)
  const lang = useSettingsStore((s) => s.lang)
  const [pressedKeys, setPressedKeys] = useState<Set<string>>(new Set())
  const [flashKeys, setFlashKeys] = useState<FlashMap>({})
  const lastFlashIdRef = useRef(0)
  const flashTimestampRef = useRef<Record<string, number>>({})
  const onKeyClickRef = useRef(onKeyClick)

  useEffect(() => {
    onKeyClickRef.current = onKeyClick
  }, [onKeyClick])

  const handlePress = useCallback((key: string) => {
    if (key.length === 1 || key === 'Backspace') onKeyClickRef.current(key)
  }, [])

  const expectedKey =
    gameState.currentIndex < gameState.text.length ? gameState.text[gameState.currentIndex] : null

  const keypad = getLessonKeypad(gameState.gameMode, gameState.lessonIndex)
  const [numpadChoice, setNumpadChoice] = useState<{ keypad: Keypad; show: boolean } | null>(null)
  const showNumpad =
    numpadChoice && numpadChoice.keypad === keypad ? numpadChoice.show : keypad === 'numpad'

  const blocked = needsBackspace(gameState)
  const guide = expectedKey !== null && !blocked ? getKeyGuide(expectedKey, keypad) : null
  const highlightKeys = new Set<string>()
  if (blocked) {
    highlightKeys.add('backspace')
  } else if (guide?.zone === 'numpad') {
    highlightKeys.add(`numpad-${guide.key}`)
  } else if (guide) {
    highlightKeys.add(guide.key === ' ' ? ' ' : guide.key.toLowerCase())
    if (guide.shiftKey) highlightKeys.add(guide.shiftKey.toLowerCase())
  } else if (expectedKey !== null) {
    highlightKeys.add(expectedKey === ' ' ? ' ' : expectedKey.toLowerCase())
  }

  // React to lastKeyFlash prop — each flash gets its own independent timer
  useEffect(() => {
    if (!lastKeyFlash || lastKeyFlash.id === lastFlashIdRef.current) return
    lastFlashIdRef.current = lastKeyFlash.id
    const keyName = lastKeyFlash.key
    const flashId = lastKeyFlash.id
    const type = lastKeyFlash.correct ? 'correct' : 'wrong'
    // Track which flash ID is active for this key
    flashTimestampRef.current[keyName] = flashId
    setFlashKeys((prev) => setFlash(prev, keyName, type))
    setTimeout(() => {
      // Only clear if this is still the active flash for this key
      if (flashTimestampRef.current[keyName] !== flashId) return
      setFlashKeys((prev) => clearFlash(prev, keyName))
    }, 200)
  }, [lastKeyFlash])

  // Listen for keyboard events for visual feedback
  useEffect(() => {
    const handleDown = (e: KeyboardEvent) => {
      const keyName = e.key.toLowerCase()
      setPressedKeys((prev) => addKey(prev, keyName))
    }
    const handleUp = (e: KeyboardEvent) => {
      const keyName = e.key.toLowerCase()
      setPressedKeys((prev) => removeKey(prev, keyName))
    }
    window.addEventListener('keydown', handleDown)
    window.addEventListener('keyup', handleUp)
    return () => {
      window.removeEventListener('keydown', handleDown)
      window.removeEventListener('keyup', handleUp)
    }
  }, [])

  return (
    <section className="keyboard-section">
      <button
        type="button"
        className="numpad-toggle"
        aria-pressed={showNumpad}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setNumpadChoice({ keypad, show: !showNumpad })}
      >
        {t(lang, 'numpadToggle')}
      </button>
      <div className="keyboard-layout">
        <div className={`keyboard ${!fingerGuide ? 'keyboard--hide-fingers' : ''}`}>
          {KEYBOARD_ROWS.map((row, ri) => (
            <div key={ri} className="keyboard-row">
              {row.map((k) => {
                const dataKey = k.key.toLowerCase()
                const label = k.label ?? k.key
                return (
                  <KeyCap
                    key={k.key}
                    className={keyClassName({
                      cls: k.cls,
                      finger: k.finger,
                      highlighted: highlightKeys.has(dataKey),
                      pressed: pressedKeys.has(dataKey),
                      flash: flashKeys[dataKey],
                    })}
                    dataKey={dataKey}
                    display={keyboardCase === 'upper' ? label.toUpperCase() : label}
                    keyValue={k.key}
                    onPress={handlePress}
                  />
                )
              })}
            </div>
          ))}
        </div>
        {showNumpad && (
          <div className={`numpad ${!fingerGuide ? 'keyboard--hide-fingers' : ''}`}>
            {NUMPAD_ROWS.flat().map((k) => {
              const dataKey = `numpad-${k.key}`
              return (
                <KeyCap
                  key={dataKey}
                  className={keyClassName({
                    cls: k.cls,
                    finger: k.finger,
                    highlighted: highlightKeys.has(dataKey),
                    numpad: true,
                  })}
                  dataKey={dataKey}
                  display={k.label ?? k.key}
                  keyValue={k.key}
                  onPress={handlePress}
                />
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
