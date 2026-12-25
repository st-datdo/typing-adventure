import type { GameState, SessionMode } from './types'

export const SESSION_MODES = [
  'classic',
  'lesson',
  'timeAttack',
  'challenge',
  'custom',
  'weakPractice',
] as const satisfies readonly SessionMode[]

export function sessionModeOf(state: Pick<GameState, 'gameMode' | 'practice'>): SessionMode {
  if (state.practice === 'custom') return 'custom'
  if (state.practice === 'weak') return 'weakPractice'
  return state.gameMode
}

export function isPracticeSession(mode: string): boolean {
  return mode === 'custom' || mode === 'weakPractice'
}
