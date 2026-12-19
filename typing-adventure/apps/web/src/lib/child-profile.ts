export const PIN_ANIMALS = ['🐶', '🐱', '🐰', '🐻', '🐼', '🦊', '🐸', '🐵', '🦁'] as const
export const PIN_LENGTH = 4
export const PIN_MAX_FAILS = 5
export const PIN_LOCK_MS = 15 * 60 * 1000
export const MAX_CHILDREN = 6
export const CHILD_AVATARS = [
  '🧒',
  '👦',
  '👧',
  '🦸',
  '🧙',
  '🧚',
  '🤖',
  '🐱',
  '🐶',
  '🦊',
  '🐼',
  '🐸',
] as const

const PIN_PATTERN = new RegExp(`^[0-${PIN_ANIMALS.length - 1}]{${PIN_LENGTH}}$`)

export function isValidPin(pin: unknown): pin is string {
  return typeof pin === 'string' && PIN_PATTERN.test(pin)
}

export function isChildAvatar(avatar: unknown): boolean {
  return typeof avatar === 'string' && (CHILD_AVATARS as readonly string[]).includes(avatar)
}

export interface PinFailureState {
  failCount: number
  lockedUntil: number | null
}

export function nextPinFailure(failCount: number, now: number): PinFailureState {
  const next = failCount + 1
  if (next >= PIN_MAX_FAILS) return { failCount: 0, lockedUntil: now + PIN_LOCK_MS }
  return { failCount: next, lockedUntil: null }
}

export function isPinLocked(lockedUntil: number | null, now: number): boolean {
  return lockedUntil !== null && lockedUntil > now
}
