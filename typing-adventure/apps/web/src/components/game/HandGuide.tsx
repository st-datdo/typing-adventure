'use client'

import { getKeyGuide, getLessonKeypad } from '@typing-adventure/game-engine'
import type { GameState, Finger, Keypad, Lang } from '@typing-adventure/game-engine'
import { useSettingsStore } from '@/stores/settings-store'
import { t, tReplace } from '@typing-adventure/i18n'
import type { TranslationKey } from '@typing-adventure/i18n'

export const FINGER_LABEL_KEYS: Record<Finger, TranslationKey> = {
  'left-pinky': 'fingerLeftPinky',
  'left-ring': 'fingerLeftRing',
  'left-middle': 'fingerLeftMiddle',
  'left-index': 'fingerLeftIndex',
  'right-index': 'fingerRightIndex',
  'right-middle': 'fingerRightMiddle',
  'right-ring': 'fingerRightRing',
  'right-pinky': 'fingerRightPinky',
  thumb: 'fingerThumb',
}

export function fingerLabelSide(finger: Finger): 'left' | 'right' {
  return finger.startsWith('right') ? 'right' : 'left'
}

interface HandGuideViewProps {
  expected: string | null
  lang: Lang
  fingerGuide: boolean
  keypad?: Keypad
}

export function HandGuideView({
  expected,
  lang,
  fingerGuide,
  keypad = 'main',
}: HandGuideViewProps) {
  if (!fingerGuide) return null

  const guide = expected !== null ? getKeyGuide(expected, keypad) : null
  const finger = guide?.finger ?? null
  const shiftFinger: Finger | null =
    guide?.shiftKey === 'ShiftLeft'
      ? 'left-pinky'
      : guide?.shiftKey === 'ShiftRight'
        ? 'right-pinky'
        : null
  const baseLabel = finger ? t(lang, FINGER_LABEL_KEYS[finger]) : ''
  const label = shiftFinger
    ? `${baseLabel} ${tReplace(lang, 'fingerShiftHint', t(lang, FINGER_LABEL_KEYS[shiftFinger]))}`
    : baseLabel

  const isActive = (id: string) => {
    if (!finger) return false
    if (finger === 'thumb') {
      return guide?.zone === 'numpad' ? id === 'finger-thumb-right' : id.includes('thumb')
    }
    return id === `finger-${finger}` || (shiftFinger !== null && id === `finger-${shiftFinger}`)
  }

  return (
    <section className="hands-guide">
      <svg
        className="hand-svg hand-left"
        aria-hidden="true"
        viewBox="0 0 260 300"
        xmlns="http://www.w3.org/2000/svg"
      >
        <ellipse className="palm-path" cx="120" cy="220" rx="75" ry="65" />
        <rect
          id="finger-left-pinky"
          className={`finger-path ${isActive('finger-left-pinky') ? 'finger--active' : ''}`}
          x="28"
          y="95"
          width="28"
          height="90"
          rx="14"
        />
        <circle className="fingertip" cx="42" cy="95" r="14" />
        <rect
          id="finger-left-ring"
          className={`finger-path ${isActive('finger-left-ring') ? 'finger--active' : ''}`}
          x="62"
          y="60"
          width="30"
          height="110"
          rx="15"
        />
        <circle className="fingertip" cx="77" cy="60" r="15" />
        <rect
          id="finger-left-middle"
          className={`finger-path ${isActive('finger-left-middle') ? 'finger--active' : ''}`}
          x="100"
          y="35"
          width="32"
          height="120"
          rx="16"
        />
        <circle className="fingertip" cx="116" cy="35" r="16" />
        <rect
          id="finger-left-index"
          className={`finger-path ${isActive('finger-left-index') ? 'finger--active' : ''}`}
          x="140"
          y="55"
          width="30"
          height="110"
          rx="15"
        />
        <circle className="fingertip" cx="155" cy="55" r="15" />
        <ellipse
          id="finger-thumb-left"
          className={`finger-path ${isActive('finger-thumb-left') ? 'finger--active' : ''}`}
          cx="200"
          cy="205"
          rx="22"
          ry="48"
          transform="rotate(25,200,205)"
        />
      </svg>

      {label && finger && (
        <div className="finger-label label--visible" data-side={fingerLabelSide(finger)}>
          {label}
        </div>
      )}

      <svg
        className="hand-svg hand-right"
        aria-hidden="true"
        viewBox="0 0 260 300"
        xmlns="http://www.w3.org/2000/svg"
      >
        <ellipse className="palm-path" cx="140" cy="220" rx="75" ry="65" />
        <rect
          id="finger-right-index"
          className={`finger-path ${isActive('finger-right-index') ? 'finger--active' : ''}`}
          x="90"
          y="55"
          width="30"
          height="110"
          rx="15"
        />
        <circle className="fingertip" cx="105" cy="55" r="15" />
        <rect
          id="finger-right-middle"
          className={`finger-path ${isActive('finger-right-middle') ? 'finger--active' : ''}`}
          x="128"
          y="35"
          width="32"
          height="120"
          rx="16"
        />
        <circle className="fingertip" cx="144" cy="35" r="16" />
        <rect
          id="finger-right-ring"
          className={`finger-path ${isActive('finger-right-ring') ? 'finger--active' : ''}`}
          x="168"
          y="60"
          width="30"
          height="110"
          rx="15"
        />
        <circle className="fingertip" cx="183" cy="60" r="15" />
        <rect
          id="finger-right-pinky"
          className={`finger-path ${isActive('finger-right-pinky') ? 'finger--active' : ''}`}
          x="204"
          y="95"
          width="28"
          height="90"
          rx="14"
        />
        <circle className="fingertip" cx="218" cy="95" r="14" />
        <ellipse
          id="finger-thumb-right"
          className={`finger-path ${isActive('finger-thumb-right') ? 'finger--active' : ''}`}
          cx="60"
          cy="205"
          rx="22"
          ry="48"
          transform="rotate(-25,60,205)"
        />
      </svg>
    </section>
  )
}

interface HandGuideProps {
  gameState: GameState
}

export function HandGuide({ gameState }: HandGuideProps) {
  const fingerGuide = useSettingsStore((s) => s.fingerGuide)
  const lang = useSettingsStore((s) => s.lang)
  const expected =
    gameState.currentIndex < gameState.text.length ? gameState.text[gameState.currentIndex] : null
  const keypad = getLessonKeypad(gameState.gameMode, gameState.lessonIndex)
  return <HandGuideView expected={expected} lang={lang} fingerGuide={fingerGuide} keypad={keypad} />
}
