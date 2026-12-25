import type { GameMode } from './types'
import { LESSONS } from './words'

export const ASSIGNMENT_MODES = [
  'classic',
  'lesson',
  'timeAttack',
  'challenge',
] as const satisfies readonly GameMode[]

export type AssignmentMode = (typeof ASSIGNMENT_MODES)[number]

export function isAssignmentMode(value: string): value is AssignmentMode {
  return (ASSIGNMENT_MODES as readonly string[]).includes(value)
}

export function isLessonIndex(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value < LESSONS.length
}
