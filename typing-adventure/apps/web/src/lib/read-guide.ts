import { getKeyGuide } from '@typing-adventure/game-engine'
import type { Finger, Keypad, Lang } from '@typing-adventure/game-engine'
import { t, tReplace } from '@typing-adventure/i18n'
import type { TranslationKey } from '@typing-adventure/i18n'

const SPOKEN_FINGERS: Record<Finger, TranslationKey> = {
  'left-pinky': 'sayFingerLeftPinky',
  'left-ring': 'sayFingerLeftRing',
  'left-middle': 'sayFingerLeftMiddle',
  'left-index': 'sayFingerLeftIndex',
  'right-index': 'sayFingerRightIndex',
  'right-middle': 'sayFingerRightMiddle',
  'right-ring': 'sayFingerRightRing',
  'right-pinky': 'sayFingerRightPinky',
  thumb: 'sayFingerThumb',
}

const SPOKEN_KEYS: Record<string, TranslationKey> = {
  '`': 'sayKeyBacktick',
  '-': 'sayKeyMinus',
  '=': 'sayKeyEquals',
  '[': 'sayKeyLeftBracket',
  ']': 'sayKeyRightBracket',
  '\\': 'sayKeyBackslash',
  ';': 'sayKeySemicolon',
  "'": 'sayKeyApostrophe',
  ',': 'sayKeyComma',
  '.': 'sayKeyPeriod',
  '/': 'sayKeySlash',
  '*': 'sayKeyStar',
  '+': 'sayKeyPlus',
}

interface ReadGuideInput {
  expected: string | null
  needsBackspace: boolean
  keypad: Keypad
  lang: Lang
}

export function readGuideText({
  expected,
  needsBackspace,
  keypad,
  lang,
}: ReadGuideInput): string | null {
  const target = needsBackspace ? 'Backspace' : expected
  const guide = target === null ? null : getKeyGuide(target, keypad)
  if (!guide) return null

  const finger = t(lang, SPOKEN_FINGERS[guide.finger])
  if (guide.key === 'Backspace') return tReplace(lang, 'sayBackspace', finger)
  if (guide.key === ' ') return tReplace(lang, 'saySpace', finger)

  const spokenKey = SPOKEN_KEYS[guide.key]
  const press = tReplace(
    lang,
    guide.zone === 'numpad' ? 'sayNumpadKey' : 'sayKey',
    spokenKey ? t(lang, spokenKey) : guide.key,
    finger,
  )
  if (!guide.shiftKey) return press
  const shiftFinger = guide.shiftKey === 'ShiftLeft' ? 'left-pinky' : 'right-pinky'
  return `${press}. ${tReplace(lang, 'sayHoldShift', t(lang, SPOKEN_FINGERS[shiftFinger]))}`
}
