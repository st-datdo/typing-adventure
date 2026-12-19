'use client'

import { useState, useEffect, useRef } from 'react'
import {
  KEYBOARD_ROWS,
  NUMPAD_ROWS,
  getKeyGuide,
  getLessonKeypad,
  needsBackspace,
} from '@typing-adventure/game-engine'
import type { GameState, KeyDef, Keypad } from '@typing-adventure/game-engine'
import { t } from '@typing-adventure/i18n'
import { useSettingsStore } from '@/stores/settings-store'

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

export function Keyboard({ gameState, onKeyClick, lastKeyFlash }: KeyboardProps) {
  const keyboardCase = useSettingsStore((s) => s.keyboardCase)
  const fingerGuide = useSettingsStore((s) => s.fingerGuide)
  const lang = useSettingsStore((s) => s.lang)
  const [pressedKeys, setPressedKeys] = useState<Set<string>>(new Set())
  const [flashKeys, setFlashKeys] = useState<Record<string, 'correct' | 'wrong'>>({})
  const lastFlashIdRef = useRef(0)
  const flashTimestampRef = useRef<Record<string, number>>({})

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
    setFlashKeys((prev) => ({ ...prev, [keyName]: type }))
    setTimeout(() => {
      // Only clear if this is still the active flash for this key
      if (flashTimestampRef.current[keyName] !== flashId) return
      setFlashKeys((prev) => {
        const next = { ...prev }
        delete next[keyName]
        return next
      })
    }, 200)
  }, [lastKeyFlash])

  // Listen for keyboard events for visual feedback
  useEffect(() => {
    const handleDown = (e: KeyboardEvent) => {
      const keyName = e.key.toLowerCase()
      setPressedKeys((prev) => new Set(prev).add(keyName))
    }
    const handleUp = (e: KeyboardEvent) => {
      const keyName = e.key.toLowerCase()
      setPressedKeys((prev) => {
        const next = new Set(prev)
        next.delete(keyName)
        return next
      })
    }
    window.addEventListener('keydown', handleDown)
    window.addEventListener('keyup', handleUp)
    return () => {
      window.removeEventListener('keydown', handleDown)
      window.removeEventListener('keyup', handleUp)
    }
  }, [])

  const renderNumpadKey = (k: KeyDef) => {
    const dataKey = `numpad-${k.key}`
    let className = 'key numpad-key'
    if (k.cls) className += ` key--${k.cls}`
    className += ` key--finger-${k.finger}`
    if (highlightKeys.has(dataKey)) className += ' key--highlight'
    return (
      <div
        key={dataKey}
        className={className}
        data-key={dataKey}
        onPointerDown={() => {
          if (k.key.length === 1) onKeyClick(k.key)
        }}
      >
        {k.label ?? k.key}
      </div>
    )
  }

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
                const keyLower = k.key.toLowerCase()
                const displayText = k.label ?? k.key
                const display = keyboardCase === 'upper' ? displayText.toUpperCase() : displayText

                let className = 'key'
                if (k.cls) className += ` key--${k.cls}`
                if (k.finger) className += ` key--finger-${k.finger}`
                if (highlightKeys.has(keyLower)) className += ' key--highlight'
                if (pressedKeys.has(keyLower)) className += ' key--pressed'
                if (flashKeys[keyLower] === 'correct') className += ' key--correct'
                if (flashKeys[keyLower] === 'wrong') className += ' key--wrong'

                return (
                  <div
                    key={k.key}
                    className={className}
                    data-key={keyLower}
                    onPointerDown={() => {
                      if (k.key.length === 1 || k.key === ' ' || k.key === 'Backspace') {
                        onKeyClick(k.key)
                      }
                    }}
                  >
                    {display}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
        {showNumpad && (
          <div className={`numpad ${!fingerGuide ? 'keyboard--hide-fingers' : ''}`}>
            {NUMPAD_ROWS.flat().map(renderNumpadKey)}
          </div>
        )}
      </div>
    </section>
  )
}
