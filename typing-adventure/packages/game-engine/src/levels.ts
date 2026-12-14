import type { Level } from './types'

export const LEVELS: readonly Level[] = ['easy', 'medium', 'hard']

export function isLevel(value: string): value is Level {
  return (LEVELS as readonly string[]).includes(value)
}
